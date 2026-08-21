import { describe, expect, it } from "vitest";

import { mockContents } from "./mockContents";
import { getContentItems } from "./contentStore";

describe("contentStore server fallback", () => {
  it("returns seeded content when window is unavailable", () => {
    expect(getContentItems()).toEqual(mockContents);
  });
});
