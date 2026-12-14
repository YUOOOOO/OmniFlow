export type Point = Readonly<{ x: number; y: number }>;
export type Viewport = Point & Readonly<{ zoom: number }>;

// Viewport translation and pointer position are in canvas-local screen pixels.
export function screenToCanvas(point: Point, viewport: Viewport): Point {
  const { x, y, zoom } = viewport;
  if (![point.x, point.y, x, y, zoom].every(Number.isFinite) || zoom <= 0)
    throw new RangeError(
      "Expected finite coordinates and a positive finite zoom",
    );
  return { x: (point.x - x) / zoom, y: (point.y - y) / zoom };
}
