import type { Point, TextNode } from "@omniflow/core";
// Shared between canvases in this renderer, separate from native text editing.
let snapshot: readonly TextNode[] = [];
let point: Point | undefined;
let offset = 0;
export function hasClipboard(): boolean {
  return snapshot.length > 0;
}
export function setPastePoint(value: Point | undefined) {
  point = value && { ...value };
}
export function copyNodes(nodes: readonly TextNode[]) {
  if (!nodes.length) return;
  snapshot = structuredClone(nodes);
  offset = 0;
  point = undefined;
}
export function pasteNodes(): TextNode[] {
  const anchor = point;
  point = undefined;
  if (!snapshot.length) return [];
  let dx: number, dy: number;
  if (anchor) {
    let x = Infinity,
      y = Infinity;
    for (const { position } of snapshot) {
      x = Math.min(x, position.x);
      y = Math.min(y, position.y);
    }
    dx = anchor.x - x;
    dy = anchor.y - y;
  } else {
    offset += 24;
    dx = dy = offset;
  }
  return structuredClone(snapshot).map((node) => ({
    ...node,
    id: crypto.randomUUID(),
    position: { x: node.position.x + dx, y: node.position.y + dy },
  }));
}
