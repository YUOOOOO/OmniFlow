import { expect, it } from "vitest";
import { applyTextCommand, shortcutFromKey } from "@omniflow/core";
import {
  copyNodes,
  pasteNodes,
  hasClipboard,
  setPastePoint,
} from "../src/renderer/nodeClipboard";
const nodes = [
  { id: "a", position: { x: 10, y: 5 }, text: "a", style: { width: 200 } },
  { id: "b", position: { x: -10, y: 15 }, text: "b", style: { width: 150 } },
];
it("snapshots attributes and offsets and consumes a world anchor once", () => {
  expect(hasClipboard()).toBe(false);
  copyNodes(nodes);
  expect(hasClipboard()).toBe(true);
  setPastePoint({ x: 0, y: -5 });
  const copies = pasteNodes();
  expect(copies.map((n) => n.position)).toEqual([
    { x: 20, y: -5 },
    { x: 0, y: 5 },
  ]);
  expect(copies[0]).toMatchObject({ style: { width: 200 } });
  expect(copies[0]).not.toHaveProperty("style", undefined);
  const more = pasteNodes();
  expect(more[0].position).not.toEqual(copies[0].position);
  expect(new Set([...nodes, ...copies, ...more].map((n) => n.id)).size).toBe(6);
});
it("removes all and inserts in single steps", () => {
  const current = { id: "c", name: "c", nodes };
  const empty = applyTextCommand(
    { current, past: [], future: [] },
    { type: "remove", ids: new Set(["a", "b"]) },
  );
  expect(empty.current.nodes).toEqual([]);
  expect(applyTextCommand(empty, { type: "undo" }).current).toBe(current);
  const pasted = applyTextCommand(empty, { type: "paste", nodes });
  expect(applyTextCommand(pasted, { type: "undo" }).current).toBe(
    empty.current,
  );
  expect(() =>
    applyTextCommand(empty, { type: "paste", nodes: [nodes[0], nodes[0]] }),
  ).toThrow();
});
it("recognizes deletion shortcuts", () => {
  for (const key of ["Delete", "Backspace"])
    expect(shortcutFromKey({ key })).toBe(key);
});
