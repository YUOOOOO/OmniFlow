import { expect, it } from "vitest";
import {
  applyTextCommand as apply,
  groupMove,
  paddedContainers,
  type TextNode,
  type TextHistory,
} from "@omniflow/core";
import { validateDocument } from "../src/main/validation";
import { copyNodes, pasteNodes } from "../src/renderer/nodeClipboard";
import { alignDrag } from "../src/renderer/smartGuides";
it("uses the reopened measured frame for snapping, but never its live expansion for exit", () => {
  const g = create("container");
  const nodes = g.current.nodes.map((n) =>
    n.id === "a"
      ? { id: n.id, text: n.text, groupId: "g", position: { x: 0, y: -88 } }
      : n,
  );
  const measured = new Map([["a", { width: 360, height: 160 }]]);
  const shown = paddedContainers(nodes, measured);
  expect(shown[3].position.y - shown[3].height! / 2).toBe(-220);
  expect(nodes[3]).toBe(g.current.nodes[3]);
  const { positions } = alignDrag(
    shown,
    new Map([["a", { x: 0, y: -139 }]]),
    1,
    false,
    true,
  );
  const moved = groupMove(nodes, positions, measured);
  expect(moved[0]).toMatchObject({ groupId: "g", position: { x: 0, y: -132 } });
  expect(moved[3].position.y - moved[3].height! / 2).toBe(-264);
  expect(
    groupMove(nodes, new Map([["a", { x: 0, y: -221 }]]), measured)[0].groupId,
  ).toBeUndefined();
});

function checkPadding(nodes: readonly TextNode[]) {
  const f = nodes.find((n) => n.id === "g")!;
  for (const n of nodes.filter((n) => n.groupId === f.id)) {
    const dx = n.position.x - f.position.x,
      dy = n.position.y - f.position.y;
    const x = (f.width! - (n.width ?? 330)) / 2,
      y = (f.height! - (n.height ?? 120)) / 2;
    expect(y + dy).toBeGreaterThanOrEqual(52);
    expect(y - dy).toBeGreaterThanOrEqual(24);
    expect(x - Math.abs(dx)).toBeGreaterThanOrEqual(24);
  }
}
it.each(["a", "c"])(
  "freezes ownership and frame during preview and pads on drop of %s",
  (id) => {
    const g = create("container");
    const positions = new Map([[id, { x: -22, y: -88 }]]);
    const h = apply(g, { type: "move", positions });
    expect(h.current.nodes[1]).toEqual(g.current.nodes[1]);
    expect(h.current.nodes.find((n) => n.id === id)?.groupId).toBe("g");
    if (id === "a")
      expect(h.current.nodes[0].position).toEqual(positions.get(id));
    checkPadding(h.current.nodes);
    const preview = groupMove(g.current.nodes, positions, undefined, true);
    expect(preview[3]).toEqual(g.current.nodes[3]);
    const index = id === "a" ? 0 : 2;
    expect(preview[index]).toEqual({
      ...g.current.nodes[index],
      position: positions.get(id),
    });
    expect(apply(h, { type: "undo" }).current).toEqual(g.current);
  },
);
it("keeps padding on resize, reset and group shrink", () => {
  const g = create("container");
  for (const change of [
    { id: "a", width: 400, height: 300 },
    { id: "a" },
    { id: "g", width: 274, height: 120 },
  ]) {
    const h = apply(g, { type: "resize", ...change });
    checkPadding(h.current.nodes);
    expect(apply(h, { type: "undo" }).current).toEqual(g.current);
  }
});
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
it("avoids a stationary sibling only on release, skipping the moving node's old slot", () => {
  const g = create("container");
  const positions = new Map([["a", { x: 300, y: 0 }]]);
  const preview = groupMove(g.current.nodes, positions, undefined, true);
  expect(preview[0].position).toEqual(preview[1].position);
  const h = apply(g, { type: "move", positions });
  expect(h.current.nodes[0].position).toEqual({ x: 76, y: 0 });
  expect(h.current.nodes[1]).toEqual(g.current.nodes[1]);
  expect(apply(h, { type: "undo" }).current).toEqual(g.current);
});
it("refits diagonal departures without moving survivors in one history step", () => {
  const diagonal = apply(history, {
    type: "move",
    positions: new Map([["a", { x: -300, y: -200 }]]),
  });
  const g = apply(diagonal, {
    type: "group",
    kind: "container",
    id: "g",
    ids: new Set(["a", "b"]),
    text: "Group",
  });
  for (const [id, index] of [
    ["b", 0],
    ["a", 1],
  ] as const) {
    const h = apply(g, {
      type: "move",
      positions: new Map([[id, { x: 900, y: 800 }]]),
    });
    const survivor = g.current.nodes[index];
    expect(h.current.nodes[index]).toEqual(survivor);
    expect(h.current.nodes[3]).toMatchObject({
      width: 378,
      height: 196,
      position: { x: survivor.position.x, y: survivor.position.y - 14 },
    });
    const undo = apply(h, { type: "undo" });
    expect(undo.current).toEqual(g.current);
    expect(apply(undo, { type: "redo" }).current).toEqual(h.current);
  }
});
it("shrinks an emptied batch at the original top left and fits transfers", () => {
  const g = create("container");
  const empty = apply(g, {
    type: "move",
    positions: new Map([
      ["a", { x: -500, y: 0 }],
      ["b", { x: -900, y: 0 }],
    ]),
  });
  expect(empty.current.nodes[3]).toMatchObject({
    width: 378,
    height: 196,
    position: { x: 65, y: -14 },
  });
  const two = apply(g, {
    type: "group",
    kind: "container",
    id: "other",
    text: "Other",
    ids: new Set(["c"]),
  });
  const positions = new Map([["b", { x: 600, y: 0 }]]);
  const preview = groupMove(two.current.nodes, positions, undefined, true);
  expect(preview[1]).toMatchObject({
    groupId: "g",
    position: { x: 600, y: 0 },
  });
  expect(preview.slice(3)).toEqual(two.current.nodes.slice(3));
  const moved = apply(two, { type: "move", positions });
  expect(moved.current.nodes[3].width).toBe(378);
  expect(moved.current.nodes[1].groupId).toBe("other");
  expect(moved.current.nodes[4].height).toBe(340);
  expect(apply(moved, { type: "undo" }).current).toEqual(two.current);
});
it("includes measured edges of all remaining members", () => {
  const added = apply(history, {
    type: "add",
    node: { id: "d", text: "D", position: { x: -200, y: -150 } },
  });
  const measured = new Map([["d", { width: 300, height: 200 }]]);
  const group = apply(added, {
    type: "group",
    kind: "container",
    id: "g",
    text: "Group",
    ids: new Set(["a", "b", "d"]),
    measured,
  });
  const moved = apply(group, {
    type: "move",
    positions: new Map([["b", { x: 900, y: 0 }]]),
    measured,
  });
  expect(moved.current.nodes[4]).toMatchObject({
    width: 498,
    height: 386,
    position: { x: -125, y: -109 },
  });
  expect(moved.current.nodes[3]).toEqual(group.current.nodes[3]);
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

it("keeps the incoming gap when a sibling is placed later in a mixed drag", () => {
  const [a, b, c, frame] = create("container").current.nodes;
  const nodes = [
    { ...c, position: { x: -210, y: 0 } },
    a,
    { ...b, position: { x: 500, y: 0 } },
    frame,
  ];
  const [incoming, sibling] = groupMove(
    nodes,
    new Map([
      ["c", { x: 20, y: 0 }],
      ["a", { x: 230, y: 0 }],
    ]),
  );
  expect(incoming.groupId).toBe("g");
  expect(sibling.position.x - incoming.position.x).toBe(224);
});
it("persists the visible minimum frame on a small drop into an empty container", () => {
  const [, , c, frame] = create("container").current.nodes;
  const nodes = [
    { ...c, width: 48, height: 80 },
    { ...frame, width: 180, height: 110, position: { x: 0, y: 0 } },
  ];
  const dropped = groupMove(nodes, new Map([["c", { x: 40, y: 0 }]]));
  expect(dropped[0].groupId).toBe("g");
  expect(dropped).toEqual(paddedContainers(dropped));
  const moved = groupMove(dropped, new Map([["c", { x: 0, y: 0 }]]));
  expect(moved[1]).toEqual(dropped[1]);
});

it("highlights incoming cards while preserving preview ownership", () => {
  const nodes = create("container").current.nodes;
  const targets = new Set<string>();
  const positions = new Map([["c", { x: 100, y: 0 }]]);
  const preview = groupMove(nodes, positions, undefined, true, targets);
  expect([...targets]).toEqual(["g"]);
  expect(preview[2].groupId).toBeUndefined();
  expect(preview[3]).toEqual(nodes[3]);
  expect(groupMove(nodes, positions)[2].groupId).toBe("g");
  const inside = new Set<string>();
  groupMove(nodes, new Map([["a", { x: 10, y: 0 }]]), undefined, true, inside);
  expect(inside.size).toBe(0);
});

it.each(["vertical", "horizontal", "grid"] as const)(
  "inserts, reorders and closes gaps in %s",
  (layout) => {
    const initial = create("container");
    const g = apply(initial, { type: "configure", id: "g", patch: { layout } });
    const [a, b, , frame] = g.current.nodes;
    expect(b.position.y - a.position.y).toBe(layout === "vertical" ? 144 : 0);
    expect(b.position.x - a.position.x).toBe(layout === "vertical" ? 0 : 224);
    const positions = new Map([
      ["c", { x: a.position.x - 10, y: a.position.y - 10 }],
    ]);
    const lines = new Map();
    const preview = groupMove(
      g.current.nodes,
      positions,
      undefined,
      true,
      new Set(),
      lines,
    );
    expect(lines.has("g")).toBe(true);
    expect(preview[3]).toEqual(frame);
    const added = apply(g, { type: "move", positions });
    expect(added.current.nodes[2].position).toEqual(a.position);
    if (layout === "grid")
      expect(added.current.nodes[1].position.y).toBe(a.position.y + 144);
    const moved = apply(added, {
      type: "move",
      positions: new Map([
        ["b", { x: a.position.x - 20, y: a.position.y - 20 }],
      ]),
    });
    expect(moved.current.nodes[1].position).toEqual(a.position);
    const out = apply(moved, {
      type: "move",
      positions: new Map([["b", { x: 2000, y: 2000 }]]),
    });
    expect(out.current.nodes[2].position).toEqual(a.position);
    expect(apply(out, { type: "undo" }).current).toEqual(moved.current);
    expect(apply(g, { type: "undo" }).current).toEqual(initial.current);
    const free = apply(out, {
      type: "configure",
      id: "g",
      patch: { layout: "free" },
    });
    expect(free.current.nodes[2]).toEqual(out.current.nodes[2]);
  },
);
