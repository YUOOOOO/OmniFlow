import { it, expect } from "vitest";
import {
  applyTextCommand as apply,
  layerOrder,
  layerState,
  type TextHistory,
} from "@omniflow/core";
const h: TextHistory = {
  past: [],
  future: [],
  current: {
    id: "canvas",
    name: "A",
    nodes: ["a", "b", "c"].map((id, i) => ({
      id,
      text: id,
      width: 100 + i * 20,
      height: 100,
      position: { x: [0, 170, 500][i], y: i * 20 },
    })),
  },
};
const ids = new Set(["a", "b", "c"]);
it("keeps siblings together and protects locked containers across undo", () => {
  const g = apply(h, {
    type: "group",
    kind: "container",
    id: "g",
    ids: new Set(["a", "b"]),
    text: "G",
  });
  const group = new Set(["g"]);
  const back = apply(g, { type: "layer", ids: group, action: "back" });
  expect(layerOrder(back.current.nodes).map((n) => n.id)).toEqual([
    "g",
    "a",
    "b",
    "c",
  ]);
  const locked = apply(back, { type: "layer", ids: group, action: "lock" });
  expect(apply(locked, { type: "remove", ids: new Set(["a"]) })).toBe(locked);
  expect(apply(locked, { type: "undo" }).current).toEqual(back.current);
  expect(
    layerState(
      apply(back, { type: "layer", ids: group, action: "hide" }).current.nodes,
    ).hidden.size,
  ).toBe(3);
});
it("distributes unequal widths by edge gaps and reverses a batch in one step", () => {
  const spaced = apply(h, { type: "arrange", action: "spaceX", ids });
  expect(spaced.current.nodes[1].position.x).toBe(240);
  expect(apply(spaced, { type: "undo" }).current).toEqual(h.current);
  expect(
    apply(h, { type: "arrange", action: "size", ids }).current.nodes.map(
      (n) => n.width,
    ),
  ).toEqual([140, 140, 140]);
});
