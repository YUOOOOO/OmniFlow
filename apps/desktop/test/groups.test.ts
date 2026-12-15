import { expect, it } from "vitest";
import { applyTextCommand as apply, type TextHistory } from "@omniflow/core";
import { validateDocument } from "../src/main/validation";
import { copyNodes, pasteNodes } from "../src/renderer/nodeClipboard";
const history: TextHistory = {
  past: [],
  future: [],
  current: {
    id: "c",
    name: "C",
    nodes: ["a", "b", "c"].map((id, i) => ({
      id,
      text: id,
      position: { x: i * 300, y: 0 },
      width: 200,
      height: 120,
    })),
  },
};
const create = (kind: "ordinary" | "container") =>
  apply(history, {
    type: "group",
    kind,
    id: "g",
    ids: new Set(["a", "b"]),
    text: "Group",
  });
const doc = (h: unknown) => ({
  workspaceId: "w",
  canvasId: "c",
  background: "dots",
  revision: 0,
  history: h,
});
it("moves and scales ordinary members once and ungroups without losing content", () => {
  const g = create("ordinary");
  const frame = g.current.nodes.find((n) => n.id === "g")!;
  const moved = apply(g, {
    type: "move",
    positions: new Map([["a", { x: 30, y: 25 }]]),
  });
  expect(moved.current.nodes[1].position).toEqual({ x: 330, y: 25 });
  expect(apply(moved, { type: "undo" }).current).toEqual(g.current);
  const scaled = apply(g, {
    type: "resize",
    id: "g",
    width: frame.width! * 2,
    height: frame.height! * 2,
  });
  expect(scaled.current.nodes[0].width).toBe(400);
  expect(
    scaled.current.nodes[1].position.x - scaled.current.nodes[0].position.x,
  ).toBe(600);
  expect(apply(g, { type: "ungroup", id: "g" }).current).toEqual(
    history.current,
  );
});
it("keeps existing centres and grows once on a conflicting drop", () => {
  const g = create("container");
  const h = apply(g, {
    type: "move",
    positions: new Map([["c", { x: 0, y: 0 }]]),
  });
  const [a, b, c, frame] = h.current.nodes;
  expect([a, b]).toEqual(g.current.nodes.slice(0, 2));
  expect(Math.abs(c.position.y)).toBe(144);
  expect(frame.height).toBe(340);
  expect(apply(h, { type: "undo" }).current).toEqual(g.current);
});
it("reserves measured batch slots and keeps a free drop unchanged", () => {
  const g = create("container");
  const extra = apply(g, {
    type: "add",
    node: { id: "d", text: "d", position: { x: 800, y: 0 } },
  });
  const p = { x: 150, y: 0 };
  const h = apply(extra, {
    type: "move",
    positions: new Map([["d", p]]),
    measured: new Map([["d", { width: 48, height: 80 }]]),
  });
  expect(h.current.nodes.find((n) => n.id === "d")).toMatchObject({
    position: p,
    groupId: "g",
  });
  expect(h.current.nodes[3]).toEqual(g.current.nodes[3]);
  const batch = apply(extra, {
    type: "move",
    positions: new Map([
      ["c", p],
      ["d", p],
    ]),
    measured: new Map([["d", { width: 48, height: 80 }]]),
  });
  const [, , c, , d] = batch.current.nodes;
  expect([c.groupId, d.groupId]).toEqual(["g", "g"]);
  expect(Math.abs(c.position.y - d.position.y)).toBeGreaterThanOrEqual(124);
  expect(apply(batch, { type: "undo" }).current).toEqual(extra.current);
});
it("drop, leave and collapse preserve contents and one undo step", () => {
  const g = create("container");
  const inside = apply(g, {
    type: "move",
    positions: new Map([["c", { x: 100, y: 10 }]]),
  });
  expect(inside.current.nodes[2].groupId).toBe("g");
  const outside = apply(inside, {
    type: "move",
    positions: new Map([["c", { x: 900, y: 10 }]]),
  });
  expect(outside.current.nodes[2].groupId).toBeUndefined();
  expect(apply(outside, { type: "undo" }).current).toEqual(inside.current);
  const folded = apply(inside, {
    type: "configure",
    id: "g",
    patch: { collapsed: true },
  });
  expect(folded.current.nodes.slice(0, 3)).toEqual(
    inside.current.nodes.slice(0, 3),
  );
  copyNodes(folded.current.nodes);
  const pasted = pasteNodes();
  expect(pasted[0].groupId).toBe(pasted[3].id);
  expect(pasted[3].id).not.toBe("g");
  expect(pasted[3].group?.collapsed).toBe(true);
  copyNodes([pasted[0]]);
  expect(pasteNodes()[0].groupId).toBeUndefined();
});
it("accepts legacy snapshots and rejects dangling, recursive and malformed groups across history", () => {
  validateDocument(doc(history));
  const g = create("container");
  validateDocument(doc(g));
  for (const patch of [
    { groupId: "g" },
    { groupId: "missing" },
    { group: { kind: "fake" } },
  ]) {
    const nodes = g.current.nodes.map((n) =>
      n.id === "g" ? { ...n, ...patch } : n,
    );
    expect(() =>
      validateDocument(doc({ ...g, future: [{ ...g.current, nodes }] })),
    ).toThrow();
  }
});
