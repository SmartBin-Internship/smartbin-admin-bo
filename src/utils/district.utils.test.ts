import { describe, it, expect } from "vitest";
import {
  toCanonicalDistrictId,
  isMatchingDistrict,
  extractDistrictFromLocation,
  matchKnownDistrict,
  toCanonicalDistrictName,
  getCanonicalDistrictVariants,
} from "./district.utils";

describe("district.utils", () => {
  describe("toCanonicalDistrictId", () => {
    it("should return null for nullish/empty input", () => {
      expect(toCanonicalDistrictId(null)).toBeNull();
      expect(toCanonicalDistrictId(undefined)).toBeNull();
      expect(toCanonicalDistrictId("")).toBeNull();
      expect(toCanonicalDistrictId("   ")).toBeNull();
    });

    it("should normalize district names to canonical lowercase", () => {
      expect(toCanonicalDistrictId("Daun Penh")).toBe("daun penh");
      expect(toCanonicalDistrictId("  CHAMKAR MON  ")).toBe("chamkar mon");
    });

    it("should strip leading 'Khan ' and 'District ' prefixes", () => {
      expect(toCanonicalDistrictId("Khan Daun Penh")).toBe("daun penh");
      expect(toCanonicalDistrictId("khan daun penh")).toBe("daun penh");
      expect(toCanonicalDistrictId("District Sen Sok")).toBe("sen sok");
    });

    it("should normalize separators (hyphens, underscores)", () => {
      expect(toCanonicalDistrictId("Daun-Penh")).toBe("daun penh");
      expect(toCanonicalDistrictId("Sen_Sok")).toBe("sen sok");
    });

    it("should normalize transliteration aliases like Tuol/Toul Kork and BKK", () => {
      expect(toCanonicalDistrictId("Tuol Kork")).toBe("toul kork");
      expect(toCanonicalDistrictId("Khan Tuol Kork")).toBe("toul kork");
      expect(toCanonicalDistrictId("Tuol Kouk")).toBe("toul kork");
      expect(toCanonicalDistrictId("Doun Penh")).toBe("daun penh");
      expect(toCanonicalDistrictId("BKK1")).toBe("boeung keng kang");
      expect(toCanonicalDistrictId("Boeung Keng Kang")).toBe(
        "boeung keng kang",
      );
    });
  });

  describe("matchKnownDistrict", () => {
    it("should match canonical and aliased district names", () => {
      expect(matchKnownDistrict("Daun Penh")).toBe("Daun Penh");
      expect(matchKnownDistrict("Khan Daun Penh")).toBe("Daun Penh");
      expect(matchKnownDistrict("Tuol Kork")).toBe("Toul Kork");
      expect(matchKnownDistrict("tuol kouk")).toBe("Toul Kork");
      expect(matchKnownDistrict("doun penh")).toBe("Daun Penh");
      expect(matchKnownDistrict("BKK1")).toBe("Boeung Keng Kang");
    });

    it("should return null for unknown district / location strings", () => {
      expect(matchKnownDistrict(null)).toBeNull();
      expect(matchKnownDistrict("")).toBeNull();
      expect(matchKnownDistrict("Building A, Rooftop Sector 1")).toBeNull();
      expect(matchKnownDistrict("Riverside Walk")).toBeNull();
    });
  });

  describe("toCanonicalDistrictName", () => {
    it("should return Title Case canonical name for known districts", () => {
      expect(toCanonicalDistrictName("tuol kork")).toBe("Toul Kork");
      expect(toCanonicalDistrictName("Khan Tuol Kork")).toBe("Toul Kork");
      expect(toCanonicalDistrictName("doun penh")).toBe("Daun Penh");
      expect(toCanonicalDistrictName("bkk1")).toBe("Boeung Keng Kang");
    });

    it("should clean prefix for unknown districts", () => {
      expect(toCanonicalDistrictName("Khan Custom Area")).toBe("Custom Area");
      expect(toCanonicalDistrictName("District 1")).toBe("District 1");
    });
  });

  describe("getCanonicalDistrictVariants", () => {
    it("should return all alias and prefix variants for Toul Kork", () => {
      const variants = getCanonicalDistrictVariants("Tuol Kork");
      expect(variants).toContain("toul kork");
      expect(variants).toContain("tuol kork");
      expect(variants).toContain("khan toul kork");
      expect(variants).toContain("khan tuol kork");
    });

    it("should return all variants for Daun Penh", () => {
      const variants = getCanonicalDistrictVariants("Daun Penh");
      expect(variants).toContain("daun penh");
      expect(variants).toContain("doun penh");
      expect(variants).toContain("khan daun penh");
      expect(variants).toContain("khan doun penh");
    });

    it("should return all variants for Boeung Keng Kang", () => {
      const variants = getCanonicalDistrictVariants("BKK1");
      expect(variants).toContain("boeung keng kang");
      expect(variants).toContain("bkk");
      expect(variants).toContain("bkk1");
      expect(variants).toContain("khan bkk1");
    });
  });

  describe("extractDistrictFromLocation", () => {
    it("should extract district from bullet pattern", () => {
      expect(
        extractDistrictFromLocation("Khan Daun Penh • (Embassy of Canada)"),
      ).toBe("Daun Penh");
      expect(extractDistrictFromLocation("Daun Penh • Sector 1-A")).toBe(
        "Daun Penh",
      );
      expect(extractDistrictFromLocation("Khan Tuol Kork • (Street 528)")).toBe(
        "Toul Kork",
      );
    });

    it("should extract district from route pattern", () => {
      expect(extractDistrictFromLocation("Route 01 - Daun Penh")).toBe(
        "Daun Penh",
      );
    });

    it("should extract district from comma pattern", () => {
      expect(
        extractDistrictFromLocation("Central Market, Khan Daun Penh"),
      ).toBe("Daun Penh");
      expect(extractDistrictFromLocation("Building A, Sen Sok")).toBe(
        "Sen Sok",
      );
    });

    it("should return null when location does not match a known district", () => {
      expect(extractDistrictFromLocation("  Riverside Walk  ")).toBeNull();
      expect(
        extractDistrictFromLocation("Building A, Rooftop Sector 1"),
      ).toBeNull();
      expect(extractDistrictFromLocation("Headquarters Office")).toBeNull();
    });
  });

  describe("isMatchingDistrict", () => {
    it("should return true when user and asset district match canonical ID", () => {
      expect(isMatchingDistrict("Daun Penh", "Daun Penh")).toBe(true);
      expect(isMatchingDistrict("Daun Penh", "Khan Daun Penh")).toBe(true);
      expect(isMatchingDistrict("Khan Daun Penh", "Daun Penh")).toBe(true);
    });

    it("should return false when districts differ", () => {
      expect(isMatchingDistrict("Daun Penh", "Chamkar Mon")).toBe(false);
      expect(isMatchingDistrict("Daun Penh", "Sen Sok")).toBe(false);
    });

    it("should return false when districts differ even if location text contains user district", () => {
      // User is Sen Sok; asset is Daun Penh with location text mentioning Sen Sok
      expect(
        isMatchingDistrict("Sen Sok", "Daun Penh", "Building A, Sen Sok"),
      ).toBe(false);
      expect(
        isMatchingDistrict(
          "Sen Sok",
          "Daun Penh",
          "Khan Sen Sok • (Border Road)",
        ),
      ).toBe(false);
      expect(
        isMatchingDistrict("Daun Penh", "Chamkar Mon", "Route 01 - Daun Penh"),
      ).toBe(false);
    });

    it("should fallback to location ONLY when assetDistrict is missing or empty", () => {
      expect(
        isMatchingDistrict(
          "Daun Penh",
          null,
          "Khan Daun Penh • (Embassy of Canada)",
        ),
      ).toBe(true);
      expect(
        isMatchingDistrict(
          "Daun Penh",
          undefined,
          "Khan Daun Penh • (Embassy of Canada)",
        ),
      ).toBe(true);
      expect(
        isMatchingDistrict(
          "Daun Penh",
          "",
          "Khan Daun Penh • (Embassy of Canada)",
        ),
      ).toBe(true);
      expect(
        isMatchingDistrict(
          "Daun Penh",
          "   ",
          "Khan Daun Penh • (Embassy of Canada)",
        ),
      ).toBe(true);
      expect(
        isMatchingDistrict("Daun Penh", null, "Route 01 - Daun Penh"),
      ).toBe(true);
      expect(
        isMatchingDistrict("Daun Penh", null, "Central Market, Khan Sen Sok"),
      ).toBe(false);
    });

    it("should return false if userDistrict is missing or empty", () => {
      expect(isMatchingDistrict(null, "Daun Penh", "Daun Penh")).toBe(false);
      expect(isMatchingDistrict(undefined, "Daun Penh", "Daun Penh")).toBe(
        false,
      );
      expect(isMatchingDistrict("", "Daun Penh", "Daun Penh")).toBe(false);
      expect(isMatchingDistrict("   ", "Daun Penh", "Daun Penh")).toBe(false);
    });

    it("should match transliteration aliases across userDistrict and assetDistrict", () => {
      expect(isMatchingDistrict("Toul Kork", "Tuol Kork")).toBe(true);
      expect(isMatchingDistrict("Toul Kork", "Khan Tuol Kork")).toBe(true);
      expect(
        isMatchingDistrict("Toul Kork", null, "Khan Toul Kork • (Street 528)"),
      ).toBe(true);
    });
  });
});
