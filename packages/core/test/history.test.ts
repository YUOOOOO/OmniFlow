import { expect, test } from "vitest";
import { applyTextCommand, type TextHistory } from "../src/index";

const start: TextHistory = {
  current: { id: "n", text: "想法", position: { x: 0, y: 0 } },
  past: [],
};
test("a move and an edit undo independently", () => {
  const edited = applyTextCommand(start, {
    type: "edit",
    text: "中文\n第二行",
  });
  const moved = applyTextCommand(edited, {
    type: "move",
    position: { x: -123, y: 4.5 },
  });
  expect(moved.current.position).toEqual({ x: -123, y: 4.5 });
  expect(applyTextCommand(moved, { type: "undo" })).toEqual(edited);
  expect(applyTextCommand(edited, { type: "undo" })).toEqual(start);
});
test("empty undo and unchanged commands do not create history", () => {
  expect(applyTextCommand(start, { type: "undo" })).toBe(start);
  expect(applyTextCommand(start, { type: "edit", text: "想法" })).toBe(start);
  expect(
    applyTextCommand(start, { type: "move", position: { x: 0, y: 0 } }),
  ).toBe(start);
});
test("invalid coordinates cannot enter history", () => {
  expect(() =>
    applyTextCommand(start, { type: "move", position: { x: Infinity, y: 0 } }),
  ).toThrow(RangeError);
});
