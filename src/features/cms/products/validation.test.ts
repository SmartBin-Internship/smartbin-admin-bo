import { describe, expect, it } from "vitest";

import { mockProducts } from "./data/mockProducts";
import { isProductComplete } from "./validation";
import { createMediaReference } from "../media/data/mediaStore";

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

  it("treats a dangling media reference as incomplete", () => {
    const productWithMissingMedia = {
      ...mockProducts[0],
      images: [createMediaReference("missing-media-id")],
    };

    expect(isProductComplete(productWithMissingMedia)).toBe(false);
  });
});
