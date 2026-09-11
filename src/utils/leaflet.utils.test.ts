// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from "vitest";
import L from "leaflet";
import { initLeaflet } from "./leaflet.utils";

describe("leaflet.utils", () => {
  beforeEach(() => {
    initLeaflet();
  });

  it("safely handles getPosition with undefined or null element without throwing _leaflet_pos error", () => {
    expect(() => {
      // @ts-expect-error testing undefined argument
      const pos = L.DomUtil.getPosition(undefined);
      expect(pos).toBeDefined();
      expect(pos.x).toBe(0);
      expect(pos.y).toBe(0);
    }).not.toThrow();

    expect(() => {
      // @ts-expect-error testing null argument
      const pos = L.DomUtil.getPosition(null);
      expect(pos).toBeDefined();
      expect(pos.x).toBe(0);
      expect(pos.y).toBe(0);
    }).not.toThrow();
  });

  it("safely handles setPosition with undefined or null element without throwing error", () => {
    expect(() => {
      // @ts-expect-error testing undefined argument
      L.DomUtil.setPosition(undefined, new L.Point(10, 20));
    }).not.toThrow();

    expect(() => {
      // @ts-expect-error testing null argument
      L.DomUtil.setPosition(null, new L.Point(10, 20));
    }).not.toThrow();
  });

  it("correctly retrieves position from a valid DOM element", () => {
    const div = document.createElement("div");
    const point = new L.Point(42, 84);
    L.DomUtil.setPosition(div, point);

    const pos = L.DomUtil.getPosition(div);
    expect(pos.x).toBe(42);
    expect(pos.y).toBe(84);
  });
});
