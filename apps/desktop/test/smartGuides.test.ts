import { expect, it } from "vitest";
import { alignDrag } from "../src/renderer/smartGuides";

const box = (id: string, x: number, y: number, width = 100, height = 80) => ({
  id,
  position: { x, y },
  measured: { width, height },
});
it("ignores hidden targets", () => {
  const hidden = { ...box("h", 102, 200), hidden: true };
  const raw = new Map([["a", { x: 100, y: 200 }]]);
  expect(
    alignDrag([box("a", 0, 0), hidden], raw, 1, true, false).guides,
  ).toEqual({});
});
const target = box("t", 0, 0, 200, 120);
for (const zoom of [0.25, 1, 1.25, 4])
  it(`uses screen tolerance at ${zoom}`, () => {
    const drag = (d: number) =>
      alignDrag(
        [box("a", 400, 400, 100, 260), target],
        new Map([["a", { x: 150 + d / zoom, y: -d / zoom }]]),
        zoom,
        true,
        false,
      );
    expect(drag(6).positions.get("a")?.x).toBeCloseTo(150, 9);
    expect(drag(6).positions.get("a")?.y).toBeCloseTo(0, 9);
    expect(drag(7).guides).toEqual({});
  });
it("aligns selection bounds once, excluding all members", () => {
  const nodes = [box("a", -60, 0), box("b", 60, 0), target];
  const raw = new Map([
    ["a", { x: 154, y: 99 }],
    ["b", { x: 274, y: 99 }],
  ]);
  const result = alignDrag(nodes, raw, 1, true, true);
  expect([...result.positions.values()]).toEqual([
    { x: 150, y: 100 },
    { x: 270, y: 100 },
  ]);
  expect(result.guides).toEqual({ x: 100, y: 60 });
  expect(alignDrag(nodes.slice(0, 2), raw, 1, true, false).guides).toEqual({});
  expect([...alignDrag(nodes, raw, 1, false, true).positions.values()]).toEqual(
    [
      { x: 154, y: 110 },
      { x: 274, y: 110 },
    ],
  );
});
it("uses nearest center and falls back to grid per axis", () => {
  const result = alignDrag(
    [target, box("b", 4, 600), box("a", 500, 200)],
    new Map([["a", { x: 3, y: 205 }]]),
    1,
    true,
    true,
  );
  expect(result.guides).toEqual({ x: 4 });
  expect(result.positions.get("a")).toEqual({ x: 4, y: 198 });
});
