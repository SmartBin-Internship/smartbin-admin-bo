import type { CmsContent, PublishPage } from "../types/content.type";
import { getRequiredFieldKeys } from "../schema/pageContentSchema";

export interface ContentReadiness {
  /** Every required field for this section has a non-empty value. */
  isReady: boolean;
  /** Keys of required fields that are still empty. */
  missingRequired: string[];
  /** Draft, or published/unpublished while still missing required copy. */
  needsAttention: boolean;
}

/** Work out whether a single section is complete enough to go live. */
export function getContentReadiness(content: CmsContent): ContentReadiness {
  const requiredKeys = getRequiredFieldKeys(
    content.page as PublishPage,
    content.sectionKey,
  );

  const missingRequired = requiredKeys.filter((key) => {
    const value = content.fields?.[key];
    return typeof value !== "string" || value.trim().length === 0;
  });

  // Fall back to the legacy heading/body pair when there is no field schema.
  const hasLegacyCopy =
    content.heading.trim().length > 0 || content.body.trim().length > 0;
  const isReady =
    missingRequired.length === 0 && (requiredKeys.length > 0 || hasLegacyCopy);

  return {
    isReady,
    missingRequired,
    needsAttention: content.status !== "published" || !isReady,
  };
}

export interface PageProgress {
  total: number;
  published: number;
  ready: number;
  needsAttention: number;
  /** Published share of the page's sections, 0–100. */
  percent: number;
}

/** Roll section readiness up to a whole website page. */
export function getPageProgress(contents: CmsContent[]): PageProgress {
  const total = contents.length;
  let published = 0;
  let ready = 0;
  let needsAttention = 0;

  for (const content of contents) {
    if (content.status === "published") published += 1;
    const readiness = getContentReadiness(content);
    if (readiness.isReady) ready += 1;
    if (readiness.needsAttention) needsAttention += 1;
  }

  return {
    total,
    published,
    ready,
    needsAttention,
    percent: total === 0 ? 0 : Math.round((published / total) * 100),
  };
}
