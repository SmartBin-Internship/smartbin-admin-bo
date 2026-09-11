export const PHNOM_PENH_DISTRICTS = [
  "Daun Penh",
  "Chamkar Mon",
  "Toul Kork",
  "7 Makara",
  "Sen Sok",
  "Meanchey",
  "Chroy Changvar",
  "Boeung Keng Kang",
  "Por Senchey",
  "Dangkao",
  "Russey Keo",
  "Chbar Ampov",
  "Prek Pnov",
  "Kamboul",
] as const;

export type PhnomPenhDistrict = (typeof PHNOM_PENH_DISTRICTS)[number];

export const DISTRICT_VARIANTS_MAP: Record<string, string[]> = {
  "toul kork": ["toul kork", "tuol kork", "tuol kouk", "toul kouk"],
  "daun penh": ["daun penh", "doun penh"],
  "boeung keng kang": [
    "boeung keng kang",
    "boeung kengkang",
    "bkk",
    "bkk1",
    "bkk 1",
    "bkk-1",
    "bkk_1",
  ],
  "chamkar mon": ["chamkar mon", "chamkarmon", "chamkar morn"],
  "7 makara": [
    "7 makara",
    "prampi makara",
    "prampir makara",
    "seven makara",
    "pram pi makara",
    "7-makara",
  ],
  "sen sok": ["sen sok", "sensok"],
  meanchey: ["meanchey", "mean chey"],
  "chroy changvar": ["chroy changvar", "chroy changva", "chrouy changvar"],
  "por senchey": ["por senchey", "pur senchey", "pou senchey", "por sen chey"],
  dangkao: ["dangkao", "dangkor"],
  "russey keo": ["russey keo", "russei keo"],
  "chbar ampov": ["chbar ampov", "chbar ampeou", "chbar ompov"],
  "prek pnov": ["prek pnov", "praek pnov"],
  kamboul: ["kamboul", "kambol"],
};

/**
 * Normalize a free-form district string to a canonical slug-style ID.
 * E.g. "  Daun Penh " -> "daun penh", "Khan Daun Penh" -> "daun penh", "Chamkar Mon" -> "chamkar mon"
 *
 * Returns null if the input is empty/nullish.
 */
export function toCanonicalDistrictId(district?: string | null): string | null {
  if (!district || !district.trim()) {
    return null;
  }
  let normalized = district
    .trim()
    .toLowerCase()
    .replace(/^khan\s+/i, "")
    .replace(/[\s_-]+/g, " ")
    .trim();

  if (normalized.startsWith("district ")) {
    const after = normalized.replace(/^district\s+/i, "").trim();
    if (
      Object.keys(DISTRICT_VARIANTS_MAP).includes(after) ||
      Object.values(DISTRICT_VARIANTS_MAP).some((arr) => arr.includes(after))
    ) {
      normalized = after;
    }
  }

  for (const [canonical, aliases] of Object.entries(DISTRICT_VARIANTS_MAP)) {
    if (normalized === canonical || aliases.includes(normalized)) {
      return canonical;
    }
  }

  return normalized;
}

/**
 * Match a raw string to one of the canonical Phnom Penh districts.
 * Returns the Title Case canonical name if matched, or null if not detected.
 */
export function matchKnownDistrict(val?: string | null): string | null {
  if (!val || !val.trim()) return null;
  const canonical = toCanonicalDistrictId(val);
  if (!canonical) return null;

  const direct = PHNOM_PENH_DISTRICTS.find(
    (d) => toCanonicalDistrictId(d) === canonical,
  );
  if (direct) return direct;

  for (const d of PHNOM_PENH_DISTRICTS) {
    const dCanon = toCanonicalDistrictId(d);
    if (dCanon) {
      const regex = new RegExp(`(^|\\W)${dCanon}(\\W|$)`, "i");
      if (regex.test(canonical)) {
        return d;
      }
      const aliases = DISTRICT_VARIANTS_MAP[dCanon] || [];
      for (const alias of aliases) {
        const aliasRegex = new RegExp(`(^|\\W)${alias}(\\W|$)`, "i");
        if (aliasRegex.test(canonical)) {
          return d;
        }
      }
    }
  }

  return null;
}

/**
 * Convert a district string (canonical ID, alias, or raw display name) into
 * its standard Title Case canonical district name (e.g. "Toul Kork", "Daun Penh").
 * If not in the Phnom Penh list, cleans any "Khan " or "District " prefix and returns trimmed.
 */
export function toCanonicalDistrictName(
  district?: string | null,
): string | null {
  if (!district || !district.trim()) return null;
  const matched = matchKnownDistrict(district);
  if (matched) return matched;
  const cleaned = district
    .trim()
    .replace(/^khan\s+/i, "")
    .replace(/^district\s+(?!\d)/i, "")
    .trim();
  return cleaned || null;
}

/**
 * Extract district from location string if it matches a known municipal district.
 * Checks bullet, hyphen, comma, "Khan <name>", or whole substring matches.
 *
 * CRITICAL: Returns null if no known district is detected (never returns the whole
 * location string), allowing fallback to the owner's district to proceed.
 */
export function extractDistrictFromLocation(
  location?: string | null,
): string | null {
  if (!location || !location.trim()) return null;

  const bulletMatch = location.match(/^(?:Khan\s+)?([^•,\n]+?)\s*•/i);
  if (bulletMatch && bulletMatch[1]?.trim()) {
    const matched = matchKnownDistrict(bulletMatch[1]);
    if (matched) return matched;
  }

  const hyphenMatch = location.match(/\s*-\s*([^,\n]+)$/);
  if (hyphenMatch && hyphenMatch[1]?.trim()) {
    const matched = matchKnownDistrict(hyphenMatch[1]);
    if (matched) return matched;
  }

  const commaMatch = location.match(/,\s*(?:Khan\s+)?([^,\n]+)$/i);
  if (commaMatch && commaMatch[1]?.trim()) {
    const matched = matchKnownDistrict(commaMatch[1]);
    if (matched) return matched;
  }

  const khanMatch = location.match(
    /(?:Khan|District)\s+([a-zA-Z0-9\s]+?)(?:[,\-•\n\(\)]|$)/i,
  );
  if (khanMatch && khanMatch[1]?.trim()) {
    const matched = matchKnownDistrict(khanMatch[1]);
    if (matched) return matched;
  }

  const direct = matchKnownDistrict(location);
  if (direct) return direct;

  return null;
}

/**
 * Return an array of canonical variants for use in district matching.
 * Expands canonical ID and its known transliterations, aliases, and prefix variants
 * (e.g. 'toul kork', 'tuol kork', 'khan toul kork', 'khan tuol kork', etc.).
 */
export function getCanonicalDistrictVariants(
  district?: string | null,
): string[] {
  const canonical = toCanonicalDistrictId(district);
  if (!canonical) return [];

  const baseAliases = DISTRICT_VARIANTS_MAP[canonical] || [canonical];
  const set = new Set<string>();

  for (const alias of baseAliases) {
    const cleaned = alias.trim().toLowerCase();
    set.add(cleaned);
    set.add(`khan ${cleaned}`);
    set.add(`district ${cleaned}`);
  }

  const trimmed = district!.trim().toLowerCase();
  set.add(trimmed);
  const withoutPrefix = trimmed
    .replace(/^khan\s+/i, "")
    .replace(/^district\s+(?!\d)/i, "")
    .trim();
  set.add(withoutPrefix);
  set.add(`khan ${withoutPrefix}`);
  set.add(`district ${withoutPrefix}`);

  return Array.from(set);
}

/**
 * Check whether an asset's district matches the user's assigned district jurisdiction.
 *
 * Strictly enforces assetDistrict when present (district mismatch = deny).
 * Only falls back to extracting/matching district from assetLocation if assetDistrict is missing.
 */
export function isMatchingDistrict(
  userDistrict?: string | null,
  assetDistrict?: string | null,
  assetLocation?: string | null,
): boolean {
  const userCanonical = toCanonicalDistrictId(userDistrict);
  if (!userCanonical) {
    return false;
  }
  const assetCanonical = toCanonicalDistrictId(assetDistrict);
  // Strict matching: If asset district is provided, district mismatch = deny.
  if (assetCanonical) {
    return userCanonical === assetCanonical;
  }
  // Fallback: Only use location text if district is missing.
  if (assetLocation) {
    const locExtracted = extractDistrictFromLocation(assetLocation);
    const locCanonical = toCanonicalDistrictId(locExtracted);
    if (locCanonical && userCanonical === locCanonical) {
      return true;
    }
  }
  return false;
}
