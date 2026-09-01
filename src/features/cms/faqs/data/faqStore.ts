import { mockFaqs } from "./mockFaqs";
import type { CmsFaq } from "../types/faq.types";

const STORAGE_KEY = "smartbin-cms-faqs";
const LOCK_KEY = `${STORAGE_KEY}-lock`;

type StoredFaqData = {
  version: number;
  items: CmsFaq[];
};

function normalizeFaqOrders(items: CmsFaq[]): CmsFaq[] {
  return items
    .map((faq, index) => ({ faq, index }))
    .sort((a, b) => {
      const aOrder =
        Number.isFinite(a.faq.order) && a.faq.order >= 1
          ? a.faq.order
          : Number.MAX_SAFE_INTEGER;
      const bOrder =
        Number.isFinite(b.faq.order) && b.faq.order >= 1
          ? b.faq.order
          : Number.MAX_SAFE_INTEGER;

      return aOrder - bOrder || a.index - b.index;
    })
    .map(({ faq }, index) => ({ ...faq, order: index + 1 }));
}

function getStoredFaqData(): StoredFaqData {
  if (typeof window === "undefined") {
    return {
      version: 0,
      items: normalizeFaqOrders(mockFaqs),
    };
  }

  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);

    if (!stored) {
      return {
        version: 0,
        items: normalizeFaqOrders(mockFaqs),
      };
    }

    const parsed: unknown = JSON.parse(stored);

    /*
     * New atomic format:
     * {
     *   version: number,
     *   items: CmsFaq[]
     * }
     */
    if (
      parsed &&
      typeof parsed === "object" &&
      "items" in parsed &&
      Array.isArray((parsed as StoredFaqData).items)
    ) {
      const data = parsed as Partial<StoredFaqData>;

      return {
        version:
          typeof data.version === "number" && Number.isFinite(data.version)
            ? data.version
            : 0,
        items: normalizeFaqOrders(data.items as CmsFaq[]),
      };
    }

    /*
     * Backward compatibility with the previous format where
     * STORAGE_KEY contained the FAQ array directly.
     */
    if (Array.isArray(parsed)) {
      const legacyVersion = Number(
        window.localStorage.getItem(`${STORAGE_KEY}-version`) ?? "0",
      );

      return {
        version:
          Number.isFinite(legacyVersion) && legacyVersion >= 0
            ? legacyVersion
            : 0,
        items: normalizeFaqOrders(parsed as CmsFaq[]),
      };
    }

    return {
      version: 0,
      items: normalizeFaqOrders(mockFaqs),
    };
  } catch {
    return {
      version: 0,
      items: normalizeFaqOrders(mockFaqs),
    };
  }
}

export function getFaqItems(): CmsFaq[] {
  return getStoredFaqData().items;
}

function writeFaqItems(items: CmsFaq[], expectedVersion?: number): boolean {
  try {
    const current = getStoredFaqData();

    /*
     * When called from an update operation, make sure the value we
     * are replacing is still the value we read before the mutation.
     */
    if (expectedVersion !== undefined && current.version !== expectedVersion) {
      return false;
    }

    const nextVersion = current.version + 1;

    const record: StoredFaqData = {
      version: nextVersion,
      items: normalizeFaqOrders(items),
    };

    /*
     * FAQ data and version are now stored in ONE localStorage record.
     * localStorage.setItem is atomic for this single key: either the
     * complete record is replaced or the existing record remains.
     */
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(record));

    return true;
  } catch {
    return false;
  }
}

export function saveFaqItems(items: CmsFaq[]): boolean {
  return writeFaqItems(normalizeFaqOrders(items));
}

async function withFaqWriteLock<T>(
  operation: () => T | Promise<T>,
): Promise<T | null> {
  try {
    return await withFaqWriteLockUnsafe(operation);
  } catch {
    return null;
  }
}

async function withFaqWriteLockUnsafe<T>(
  operation: () => T | Promise<T>,
): Promise<T> {
  const navigatorWithLocks =
    typeof navigator !== "undefined"
      ? (navigator as Navigator & {
          locks?: {
            request<T>(
              name: string,
              callback: () => T | Promise<T>,
            ): Promise<T>;
          };
        })
      : null;

  if (navigatorWithLocks?.locks) {
    return navigatorWithLocks.locks.request(LOCK_KEY, operation);
  }

  const owner = `${Date.now()}-${crypto.randomUUID()}`;
  const leaseDuration = 5_000;

  while (true) {
    const now = Date.now();
    const rawLock = window.localStorage.getItem(LOCK_KEY);

    let lock: { owner: string; expiresAt: number } | null = null;

    try {
      lock = rawLock ? JSON.parse(rawLock) : null;
    } catch {
      lock = null;
    }

    if (!lock || lock.expiresAt <= now) {
      const lockValue = JSON.stringify({
        owner,
        expiresAt: now + leaseDuration,
      });

      window.localStorage.setItem(LOCK_KEY, lockValue);

      const verifiedLock = window.localStorage.getItem(LOCK_KEY);

      if (verifiedLock !== lockValue) {
        continue;
      }

      try {
        return await operation();
      } finally {
        const currentLock = window.localStorage.getItem(LOCK_KEY);

        if (currentLock === lockValue) {
          window.localStorage.removeItem(LOCK_KEY);
        }
      }
    }

    await new Promise((resolve) => window.setTimeout(resolve, 10));
  }
}

export function updateFaqItems(
  updater: (latestFaqs: CmsFaq[]) => CmsFaq[],
): Promise<CmsFaq[] | null> {
  return withFaqWriteLock(async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const lockSnapshot = window.localStorage.getItem(LOCK_KEY);
      const latestData = getStoredFaqData();
      const latest = latestData.items;
      const version = latestData.version;

      if (window.localStorage.getItem(LOCK_KEY) !== lockSnapshot) {
        continue;
      }

      const normalized = normalizeFaqOrders(updater(latest));

      /*
       * Revalidate the fencing token immediately before committing.
       */
      if (window.localStorage.getItem(LOCK_KEY) !== lockSnapshot) {
        continue;
      }

      const currentData = getStoredFaqData();

      /*
       * Because FAQ data and version live in the same record,
       * this check validates the exact record we read.
       */
      if (currentData.version !== version) {
        continue;
      }

      if (writeFaqItems(normalized, version)) {
        return normalized;
      }
    }

    return null;
  });
}
