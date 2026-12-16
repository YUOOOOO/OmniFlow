import type { Viewport } from "@xyflow/react";
import { maxZoom, minZoom } from "./zoom";

type Size = { innerWidth: number; innerHeight: number };
type Center = { x: number; y: number; zoom: number };

function valid(value: Center | null): value is Center {
  return (
    !!value &&
    Math.abs(value.x) <= Number.MAX_SAFE_INTEGER &&
    Number.isFinite(value.x) &&
    Math.abs(value.y) <= Number.MAX_SAFE_INTEGER &&
    Number.isFinite(value.y) &&
    Number.isFinite(value.zoom) &&
    value.zoom >= minZoom &&
    value.zoom <= maxZoom
  );
}

export function viewportMemory(
  workspace: string,
  canvas: string,
  storage: () => Pick<Storage, "getItem" | "setItem">,
) {
  const key = `omniflow.viewport.v1:${JSON.stringify([workspace, canvas])}`;
  let center: Center = { x: 0, y: 0, zoom: 1 };
  try {
    const saved: Center | null = JSON.parse(storage().getItem(key) ?? "null");
    if (valid(saved)) center = saved;
  } catch {
    // Missing access or malformed JSON leaves the canvas at home.
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  function flush() {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    try {
      storage().setItem(key, JSON.stringify(center));
    } catch {
      // A local view preference must never prevent navigation or close.
    }
  }
  function viewport({ innerWidth, innerHeight }: Size): Viewport {
    return {
      x: innerWidth / 2 - center.x * center.zoom,
      y: innerHeight / 2 - center.y * center.zoom,
      zoom: center.zoom,
    };
  }
  function move({ x, y, zoom }: Viewport, size: Size) {
    if (size.innerWidth <= 0 || size.innerHeight <= 0) return;
    const current = viewport(size);
    if (x === current.x && y === current.y && zoom === current.zoom) return;
    const next = {
      x: (size.innerWidth / 2 - x) / zoom,
      y: (size.innerHeight / 2 - y) / zoom,
      zoom,
    };
    if (!valid(next)) return;
    center = next;
    clearTimeout(timer);
    timer = setTimeout(flush, 250);
  }
  return { viewport, move, flush };
}
