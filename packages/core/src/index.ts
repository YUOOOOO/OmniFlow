import {
  arrangeContainers,
  changeGroup,
  paddedContainers,
  groupMove,
  groupSelection,
  scaleGroup,
  validGroups,
  type Group,
  type GroupCommand,
  type Measurements,
} from "./groups";
import {
  arrangeSelection,
  changeLayer,
  layerState,
  type SelectionCommand,
} from "./layers";
export * from "./layers";
export * from "./groups";
export * from "./commands";

export type Point = Readonly<{ x: number; y: number }>;
export const applications = [
  { id: "input", zh: "输入", en: "Input", version: 1, window: false },
  {
    id: "notes",
    zh: "笔记",
    en: "Notes",
    version: 1,
    window: true,
    defaultSize: { width: 380, height: 260 },
    minimumSize: { width: 180, height: 110 },
    shortcut: {
      id: "createNote",
      zh: "新建笔记",
      en: "New note",
      key: "Ctrl+Alt+N",
    },
  },
  {
    id: "terminal",
    zh: "终端",
    en: "Terminal",
    version: 1,
    window: true,
    defaultSize: { width: 560, height: 330 },
    minimumSize: { width: 280, height: 150 },
    shortcut: {
      id: "createTerminal",
      zh: "新建终端",
      en: "New terminal",
      key: "Ctrl+Alt+T",
    },
  },
  {
    id: "git",
    zh: "Git",
    en: "Git",
    version: 1,
    window: true,
    defaultSize: { width: 600, height: 410 },
    minimumSize: { width: 330, height: 220 },
    shortcut: {
      id: "createGit",
      zh: "新建Git",
      en: "New Git",
      key: "Ctrl+Alt+G",
    },
  },
  {
    id: "files",
    zh: "文件管理器",
    en: "Files",
    version: 1,
    window: true,
    defaultSize: { width: 600, height: 410 },
    minimumSize: { width: 330, height: 220 },
    shortcut: {
      id: "createFiles",
      zh: "新建文件管理器",
      en: "New Files",
      key: "Ctrl+Alt+F",
    },
  },
  {
    id: "browser",
    zh: "浏览器",
    en: "Browser",
    version: 1,
    window: true,
    defaultSize: { width: 600, height: 410 },
    minimumSize: { width: 330, height: 220 },
    shortcut: {
      id: "createBrowser",
      zh: "新建浏览器",
      en: "New Browser",
      key: "Ctrl+Alt+B",
    },
  },
  {
    id: "dsh",
    zh: "DeepSeek Harness",
    en: "DeepSeek Harness",
    version: 1,
    window: true,
    defaultSize: { width: 600, height: 410 },
    minimumSize: { width: 330, height: 220 },
    shortcut: {
      id: "createDsh",
      zh: "新建DeepSeek Harness",
      en: "New DeepSeek Harness",
      key: "Ctrl+Alt+D",
    },
  },
] as const;
export type Application = (typeof applications)[number];
export type AppInstance = Readonly<{
  type: string;
  version: number;
  payload?: unknown;
  ruled?: boolean;
}>;
export function applicationFor(app?: AppInstance) {
  if (!app) return applications[0];
  return applications.find(
    (item) => item.id === app.type && item.version === app.version,
  );
}
export function createInstance(
  app: Application,
  id: string,
  position: Point,
): TextNode {
  const base = { id, position, text: "" };
  return app.window
    ? {
        ...base,
        app: { type: app.id, version: app.version },
        ...app.defaultSize,
      }
    : base;
}
export type TextNode = Readonly<{
  app?: AppInstance;
  id: string;
  position: Point;
  text: string;
  locked?: boolean;
  hidden?: boolean;
  group?: Group;
  groupId?: string;
  width?: number;
  height?: number;
}>;
// In schema 1 groups share the text field with input instances.
export function legacyNodeKind(node: TextNode) {
  return node.group ? "group" : "input";
}
export type TextCanvas = Readonly<{
  id: string;
  name: string;
  nodes: readonly TextNode[];
}>;
export type TextHistory = Readonly<{
  current: TextCanvas;
  past: readonly TextCanvas[];
  future: readonly TextCanvas[];
}>;
export type TextCommand =
  | SelectionCommand
  | GroupCommand
  | { type: "paste"; nodes: readonly TextNode[] }
  | { type: "remove"; ids: ReadonlySet<string> }
  | { type: "add"; node: TextNode }
  | {
      type: "resize";
      measured?: Measurements;
      id: string;
      width?: number;
      height?: number;
      position?: Point;
    }
  | {
      type: "move";
      measured?: Measurements;
      positions: ReadonlyMap<string, Point>;
    }
  | { type: "noteLines"; id: string; value: boolean | null }
  | { type: "edit"; id: string; text: string }
  | { type: "rename"; name: string }
  | { type: "undo" | "redo" };

export function validDimension(value: unknown) {
  return (
    value === undefined ||
    (typeof value === "number" &&
      Number.isFinite(value) &&
      value > 0 &&
      value <= 16384)
  );
}
function validateSize(node: Pick<TextNode, "width" | "height">) {
  if (!validDimension(node.width) || !validDimension(node.height))
    throw new RangeError("Invalid node size");
}
function validatePosition(position: Point) {
  if (!Number.isFinite(position.x) || !Number.isFinite(position.y))
    throw new RangeError("Expected finite position");
}

export function applyTextCommand(
  history: TextHistory,
  command: TextCommand,
): TextHistory {
  const { current, past, future } = history;
  let next: TextCanvas;
  switch (command.type) {
    case "undo": {
      const previous = past.at(-1);
      return previous
        ? {
            current: previous,
            past: past.slice(0, -1),
            future: [...future, current],
          }
        : history;
    }
    case "redo": {
      const following = future.at(-1);
      return following
        ? {
            current: following,
            past: [...past, current],
            future: future.slice(0, -1),
          }
        : history;
    }
    case "layer":
    case "arrange": {
      const updated =
        command.type === "layer"
          ? changeLayer(current.nodes, command.ids, command.action)
          : arrangeSelection(current.nodes, command);
      if (updated.every((n, i) => n === current.nodes[i])) return history;
      const nodes =
        command.type === "arrange"
          ? paddedContainers(
              updated,
              command.measured,
              new Set(
                updated.flatMap((n) =>
                  command.ids.has(n.id) && n.groupId ? [n.groupId] : [],
                ),
              ),
            )
          : updated;
      if (nodes.some((n) => n.group && (n.width! > 16384 || n.height! > 16384)))
        return history;
      next = { ...current, nodes };
      break;
    }
    case "rename": {
      const name = command.name.trim();
      if (!name || name === current.name) return history;
      next = { ...current, name };
      break;
    }
    case "group":
    case "configure":
    case "ungroup": {
      const nodes = changeGroup(current.nodes, command);
      if (
        nodes.length === current.nodes.length &&
        nodes.every((n, i) => n === current.nodes[i])
      )
        return history;
      next = { ...current, nodes };
      break;
    }
    case "remove": {
      const ids = groupSelection(current.nodes, command.ids);
      const nodes = current.nodes.filter((node) => !ids.has(node.id));
      if (nodes.length === current.nodes.length) return history;
      const parents = new Set(
        current.nodes.flatMap((n) =>
          ids.has(n.id) && n.groupId ? [n.groupId] : [],
        ),
      );
      next = { ...current, nodes: arrangeContainers(nodes, parents) };
      break;
    }
    case "paste":
    case "add": {
      const batch = command.type === "add" ? [command.node] : command.nodes;
      if (!batch.length) return history;
      const ids = new Set(current.nodes.map((node) => node.id));
      for (const node of batch) {
        validatePosition(node.position);
        validateSize(node);
        if (!node.id.trim() || ids.has(node.id))
          throw new RangeError("Expected unique node ID");
        ids.add(node.id);
      }
      next = { ...current, nodes: [...current.nodes, ...batch] };
      break;
    }
    case "resize": {
      const node = paddedContainers(current.nodes, command.measured).find(
        (n) => n.id === command.id,
      );
      if (!node) throw new RangeError("Unknown node ID");
      validateSize(command);
      const { width, height, ...base } = node;
      const position = command.position ?? node.position;
      validatePosition(position);
      if (
        width === command.width &&
        height === command.height &&
        position.x === node.position.x &&
        position.y === node.position.y
      )
        return history;
      if (node.group) {
        if (!command.width || !command.height) return history;
        next = {
          ...current,
          nodes: scaleGroup(
            current.nodes,
            node,
            command.width,
            command.height,
            position,
            command.measured,
          ),
        };
        break;
      }
      const resized = {
        ...base,
        position,
        ...(command.width === undefined ? {} : { width: command.width }),
        ...(command.height === undefined ? {} : { height: command.height }),
      };
      const nodes = current.nodes.map((n) => (n === node ? resized : n));
      // Reset removes fixed dimensions; the observer still reports the old box.
      const measured = new Map(command.measured);
      if (command.width === undefined && command.height === undefined)
        measured.delete(node.id);
      next = {
        ...current,
        nodes: node.groupId
          ? arrangeContainers(
              paddedContainers(nodes, measured, new Set([node.groupId])),
              new Set([node.groupId]),
              measured,
            )
          : nodes,
      };
      break;
    }
    case "noteLines": {
      const node = current.nodes.find((n) => n.id === command.id);
      if (
        !node?.app ||
        applicationFor(node.app)?.id !== "notes" ||
        (node.app.ruled ?? null) === command.value
      )
        return history;
      const app = { ...node.app };
      if (command.value === null) delete app.ruled;
      else app.ruled = command.value;
      next = {
        ...current,
        nodes: current.nodes.map((n) => (n === node ? { ...node, app } : n)),
      };
      break;
    }
    case "move":
    case "edit": {
      if (
        command.type === "edit" &&
        !current.nodes.some((n) => n.id === command.id)
      )
        throw new RangeError("Unknown node ID");
      const nodes =
        command.type === "move"
          ? groupMove(current.nodes, command.positions, command.measured)
          : current.nodes.map((n) =>
              n.id === command.id && command.text !== n.text
                ? { ...n, text: command.text }
                : n,
            );
      if (nodes.every((node, i) => node === current.nodes[i])) return history;
      next = { ...current, nodes };
      break;
    }
  }
  if (
    (command.type === "resize" ||
      command.type === "configure" ||
      command.type === "remove") &&
    next.nodes.some((n) => n.group && (n.width! > 16384 || n.height! > 16384))
  )
    return history;
  if (command.type !== "layer") {
    const { locked } = layerState(current.nodes);
    if (locked.size) {
      const after = new Map(next.nodes.map((n) => [n.id, n]));
      if (current.nodes.some((n) => locked.has(n.id) && after.get(n.id) !== n))
        return history;
    }
  }
  if (!validGroups(next.nodes)) throw new RangeError("Invalid group");
  for (const n of next.nodes) {
    validateSize(n);
    validatePosition(n.position);
  }
  return { current: next, past: [...past, current], future: [] };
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
