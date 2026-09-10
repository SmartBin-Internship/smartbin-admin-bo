import { describe, it, expect } from "vitest";
import {
  toCanonicalDistrictId,
  isMatchingDistrict,
  extractDistrictFromLocation,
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
  });

  describe("extractDistrictFromLocation", () => {
    it("should extract district from bullet pattern", () => {
      expect(
        extractDistrictFromLocation("Khan Daun Penh • (Embassy of Canada)"),
      ).toBe("Daun Penh");
      expect(extractDistrictFromLocation("Daun Penh • Sector 1-A")).toBe(
        "Daun Penh",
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

    it("should return trimmed input if no pattern matches", () => {
      expect(extractDistrictFromLocation("  Riverside Walk  ")).toBe(
        "Riverside Walk",
      );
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

    it("should fallback to location when assetDistrict is missing", () => {
      expect(
        isMatchingDistrict(
          "Daun Penh",
          null,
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
  });
});
