import { expect, it } from "vitest";
import { applyTextCommand, type TextHistory } from "@omniflow/core";
import { validateDocument } from "../src/main/validation";
const node = { id: "a", text: "old", position: { x: 0, y: 0 } };
const current = { id: "c", name: "canvas", nodes: [node] };
const history: TextHistory = { current, past: [], future: [] };
const doc = {
  workspaceId: "w",
  canvasId: "c",
  background: "dots",
  revision: 0,
  history,
};
const resize = {
  type: "resize",
  id: "a",
  width: 400,
  height: 220,
  position: { x: 35, y: 50 },
} as const;
it("resizes once and restores automatic dimensions", () => {
  validateDocument(doc);
  const next = applyTextCommand(history, resize);
  expect(next.current.nodes[0]).toEqual({
    ...node,
    width: 400,
    height: 220,
    position: resize.position,
  });
  expect(applyTextCommand(next, resize)).toBe(next);
  const undo = applyTextCommand(next, { type: "undo" });
  expect(undo.current).toEqual(current);
  validateDocument({ ...doc, history: undo });
  expect(applyTextCommand(undo, { type: "redo" })).toEqual(next);
  expect(
    applyTextCommand(next, { type: "resize", id: "a" }).current.nodes[0],
  ).toStrictEqual({ ...node, position: resize.position });
});
it("accepts partial sizes and rejects invalid dimensions in snapshots", () => {
  const check = (width: unknown) =>
    validateDocument({
      ...doc,
      history: {
        ...history,
        past: [{ ...current, nodes: [{ ...node, width }] }],
      },
    });
  check(320);
  for (const width of [0, -1, NaN, Infinity, "300", null])
    expect(() => check(width)).toThrow();
  expect(() => applyTextCommand(history, { ...resize, height: -1 })).toThrow();
});
