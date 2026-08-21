import { describe, expect, it } from "vitest";

import { mockProducts } from "./data/mockProducts";
import { isProductComplete } from "./validation";

describe("product validation", () => {
  it("requires at least one image before a product can be saved", () => {
    expect(
      isProductComplete({
        ...mockProducts[0],
        images: [],
      }),
    ).toBe(false);
  });

  it("allows a product with required fields and images", () => {
    expect(isProductComplete(mockProducts[0])).toBe(true);
  });
});
