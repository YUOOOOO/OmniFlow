import { expect, test } from "vitest";
import { applyTextCommand, type TextHistory } from "../src/index";

const note = { id: "n", text: "想法", position: { x: 0, y: 0 } };
const second = { ...note, id: "b", position: { x: -123, y: 4.5 } };
const start: TextHistory = {
  current: { id: "canvas", name: "画布", nodes: [note] },
  past: [],
  future: [],
};
const undo = (state: TextHistory) => applyTextCommand(state, { type: "undo" });
const redo = (state: TextHistory) => applyTextCommand(state, { type: "redo" });

test("a move and an edit undo and redo independently", () => {
  const edited = applyTextCommand(start, {
    type: "edit",
    id: note.id,
    text: "中文\n第二行",
  });
  const moved = applyTextCommand(edited, {
    type: "move",
    positions: new Map([[note.id, second.position]]),
  });
  expect(moved.current.nodes[0]).toEqual({
    ...note,
    text: "中文\n第二行",
    position: second.position,
  });
  expect(undo(moved).current).toBe(edited.current);
  const original = undo(undo(moved));
  expect(original.current).toBe(start.current);
  expect(redo(redo(original))).toEqual(moved);
});
test("empty stacks and unchanged commands preserve history, including redo", () => {
  expect(undo(start)).toBe(start);
  expect(redo(start)).toBe(start);
  const state = undo(applyTextCommand(start, { type: "add", node: second }));
  expect(
    applyTextCommand(state, { type: "edit", id: note.id, text: note.text }),
  ).toBe(state);
  expect(
    applyTextCommand(state, {
      type: "move",
      positions: new Map([[note.id, note.position]]),
    }),
  ).toBe(state);
  for (const name of ["  ", " 画布 "]) {
    expect(applyTextCommand(state, { type: "rename", name })).toBe(state);
  }
});
test("adding, editing and renaming keep IDs stable and new changes discard redo", () => {
  const added = applyTextCommand(start, { type: "add", node: second });
  expect(undo(added).current).toBe(start.current);
  const edited = applyTextCommand(added, {
    type: "edit",
    id: second.id,
    text: "B",
  });
  expect(edited.current.nodes).toEqual([note, { ...second, text: "B" }]);
  const renamed = applyTextCommand(undo(edited), {
    type: "rename",
    name: " 草稿 ",
  });
  expect(renamed.current).toEqual({ ...added.current, name: "草稿" });
  expect(redo(renamed)).toBe(renamed);
  expect(undo(renamed).current).toBe(added.current);
});
test("a multi-node drag is one reversible move", () => {
  const added = applyTextCommand(start, { type: "add", node: second });
  const moved = applyTextCommand(added, {
    type: "move",
    positions: new Map([
      [note.id, second.position],
      [second.id, note.position],
    ]),
  });
  expect(moved.current.nodes.map((item) => item.position)).toEqual([
    second.position,
    note.position,
  ]);
  expect(undo(moved).current).toBe(added.current);
});
test("invalid coordinates and node references cannot enter history", () => {
  const invalid = { x: Infinity, y: 0 };
  expect(() =>
    applyTextCommand(start, {
      type: "add",
      node: { ...second, position: invalid },
    }),
  ).toThrow(RangeError);
  expect(() => applyTextCommand(start, { type: "add", node: note })).toThrow(
    RangeError,
  );
  expect(() =>
    applyTextCommand(start, { type: "edit", id: "unknown", text: "x" }),
  ).toThrow(RangeError);
  expect(() =>
    applyTextCommand(start, {
      type: "move",
      positions: new Map([[note.id, invalid]]),
    }),
  ).toThrow(RangeError);
  expect(() =>
    applyTextCommand(start, {
      type: "move",
      positions: new Map([
        [note.id, second.position],
        ["unknown", note.position],
      ]),
    }),
  ).toThrow(RangeError);
});
