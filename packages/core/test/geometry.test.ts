import { expect, it } from "vitest";
import { screenToCanvas } from "@omniflow/core";
it("removes pan before undoing fractional zoom", () => {
  expect(
    screenToCanvas({ x: 10, y: 20 }, { x: 30, y: -5, zoom: 0.25 }),
  ).toEqual({ x: -80, y: 100 });
});
it.each([0, -1, NaN, Infinity])("rejects zoom %s", (zoom) => {
  expect(() => screenToCanvas({ x: 0, y: 0 }, { x: 0, y: 0, zoom })).toThrow(
    RangeError,
  );
});
it("rejects non-finite pointer positions", () => {
  expect(() =>
    screenToCanvas({ x: NaN, y: 1 }, { x: 0, y: 0, zoom: 1 }),
  ).toThrow(RangeError);
});
