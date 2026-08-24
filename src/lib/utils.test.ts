import { describe, it, expect } from "vitest";
import { cn } from "./utils";

describe("lib/utils test suite", () => {
  it("should merge tailwind classes properly", () => {
    const result = cn("p-4", "text-center");
    expect(result).toContain("p-4");
    expect(result).toContain("text-center");
  });
});
