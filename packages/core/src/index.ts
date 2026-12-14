export type Point = Readonly<{ x: number; y: number }>;
export type TextNode = Readonly<{ id: string; position: Point; text: string }>;
export type TextHistory = Readonly<{
  current: TextNode;
  past: readonly TextNode[];
}>;
export type TextCommand =
  | { type: "move"; position: Point }
  | { type: "edit"; text: string }
  | { type: "undo" };

export function applyTextCommand(
  history: TextHistory,
  command: TextCommand,
): TextHistory {
  const { current, past } = history;
  if (command.type === "undo") {
    const previous = past.at(-1);
    return previous ? { current: previous, past: past.slice(0, -1) } : history;
  }
  const position =
    command.type === "move" ? command.position : current.position;
  const text = command.type === "edit" ? command.text : current.text;
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y))
    throw new RangeError("Expected finite position");
  if (
    position.x === current.position.x &&
    position.y === current.position.y &&
    text === current.text
  )
    return history;
  return { current: { ...current, position, text }, past: [...past, current] };
}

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
