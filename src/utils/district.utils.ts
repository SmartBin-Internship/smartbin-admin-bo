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
  return district
    .trim()
    .toLowerCase()
    .replace(/^(khan|district)\s+/i, "")
    .replace(/[\s_-]+/g, " ")
    .trim();
}

/**
 * Check whether an asset's district matches the user's assigned district jurisdiction.
 *
 * Uses canonical exact equality with optional locationName fallback.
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
  if (assetCanonical && userCanonical === assetCanonical) {
    return true;
  }
  // Fallback: If assetDistrict is missing or doesn't match directly, check if location matches
  if (assetLocation) {
    const locExtracted = extractDistrictFromLocation(assetLocation);
    const locCanonical = toCanonicalDistrictId(locExtracted);
    if (locCanonical && userCanonical === locCanonical) {
      return true;
    }
    const locLower = assetLocation.toLowerCase();
    if (locLower.includes(userCanonical)) {
      return true;
    }
  }
  return false;
}

/**
 * Extract district from location string if it follows "Route XX - District" pattern,
 * "Khan Daun Penh • ...", "..., Khan Daun Penh", or return the trimmed location if non-empty.
 */
export function extractDistrictFromLocation(
  location?: string | null,
): string | null {
  if (!location || !location.trim()) return null;
  // Match "Khan Daun Penh • (Embassy of Canada)" or "Daun Penh • Sector 1"
  const bulletMatch = location.match(/^(?:Khan\s+)?([^•,\n]+?)\s*•/i);
  if (bulletMatch && bulletMatch[1]?.trim()) {
    return bulletMatch[1].trim();
  }
  // Match "Route 01 - Daun Penh"
  const match = location.match(/\s*-\s*([^,\n]+)$/);
  if (match && match[1]?.trim()) {
    return match[1].trim();
  }
  // Match "Central Market, Khan Daun Penh"
  const commaMatch = location.match(/,\s*(?:Khan\s+)?([^,\n]+)$/i);
  if (commaMatch && commaMatch[1]?.trim()) {
    return commaMatch[1].trim();
  }
  return location.trim();
}
