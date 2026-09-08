/**
 * Normalize a free-form district string to a canonical slug-style ID.
 * E.g. "  Daun Penh " -> "daun penh", "Chamkar Mon" -> "chamkar mon"
 *
 * Returns null if the input is empty/nullish.
 */
export function toCanonicalDistrictId(district?: string | null): string | null {
  if (!district || !district.trim()) {
    return null;
  }
  return district
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, " ")
    .trim();
}

/**
 * Check whether an asset's district matches the user's assigned district jurisdiction.
 *
 * Uses canonical exact equality only.
 */
export function isMatchingDistrict(
  userDistrict?: string | null,
  assetDistrict?: string | null,
): boolean {
  const userCanonical = toCanonicalDistrictId(userDistrict);
  if (!userCanonical) {
    return false;
  }
  const assetCanonical = toCanonicalDistrictId(assetDistrict);
  if (!assetCanonical) {
    return false;
  }
  return userCanonical === assetCanonical;
}

/**
 * Extract district from location string if it follows "Route XX - District" pattern,
 * or return the trimmed location if non-empty.
 */
export function extractDistrictFromLocation(
  location?: string | null,
): string | null {
  if (!location || !location.trim()) return null;
  const match = location.match(/\s*-\s*([^,\n]+)$/);
  if (match && match[1]?.trim()) {
    return match[1].trim();
  }
  return location.trim();
}
