import type { Point } from "@omniflow/core";

type Item = {
  id: string;
  position: Point;
  hidden?: boolean;
  measured?: { width?: number; height?: number };
};
export type Guides = { x?: number; y?: number };

// World-space centre coordinates. All moving IDs share the same correction.
export function alignDrag(
  nodes: readonly Item[],
  raw: Map<string, Point>,
  zoom: number,
  smart: boolean,
  grid: boolean,
) {
  const guides: Guides = {};
  const hidden = new Set(
    nodes.filter((node) => node.hidden).map((node) => node.id),
  );
  const anchor = [...raw].find(([id]) => !hidden.has(id))?.[1];
  if (!anchor || (!smart && !grid)) return { positions: raw, guides };
  const offset = { x: 0, y: 0 };
  for (const axis of ["x", "y"] as const) {
    if (grid) offset[axis] = Math.round(anchor[axis] / 22) * 22 - anchor[axis];
    if (!smart) continue;
    const dimension = axis === "x" ? "width" : "height";
    let min = Infinity,
      max = -Infinity;
    for (const node of nodes) {
      const point = raw.get(node.id);
      if (node.hidden || !point) continue;
      const half = (node.measured?.[dimension] ?? 0) / 2;
      min = Math.min(min, point[axis] - half);
      max = Math.max(max, point[axis] + half);
    }
    const sources = [(min + max) / 2, min, max];
    let best = Infinity;
    for (const node of nodes) {
      if (node.hidden || raw.has(node.id)) continue;
      const center = node.position[axis];
      const half = (node.measured?.[dimension] ?? 0) / 2;
      for (const target of [center, center - half, center + half]) {
        for (const source of sources) {
          const delta = target - source;
          const distance = Math.abs(delta) * zoom;
          if (distance <= 6 + 1e-9 && distance < best) {
            best = distance;
            guides[axis] = target;
            offset[axis] = delta;
          }
        }
      }
    }
  }
  const positions = new Map<string, Point>();
  for (const [id, p] of raw)
    positions.set(id, { x: p.x + offset.x, y: p.y + offset.y });
  return { positions, guides };
}
