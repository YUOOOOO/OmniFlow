import type { Point, TextNode } from "./index";
export type Group = Readonly<{
  kind: "ordinary" | "container";
  collapsed: boolean;
  background: "clear" | "tinted";
  border: "solid" | "dashed";
}>;
export type Measurements = ReadonlyMap<
  string,
  { width?: number; height?: number } | undefined
>;
export type GroupCommand =
  | {
      type: "group";
      id: string;
      ids: ReadonlySet<string>;
      kind: Group["kind"];
      text: string;
      measured?: Measurements;
    }
  | { type: "ungroup"; id: string }
  | { type: "configure"; id: string; patch: Partial<Omit<Group, "kind">> };

export function validGroups(nodes: readonly TextNode[]) {
  const frames = new Set<string>();
  for (const n of nodes) {
    if (n.group === undefined) continue;
    const g = n.group;
    if (
      !g ||
      typeof g !== "object" ||
      Array.isArray(g) ||
      Object.keys(g).length !== 4 ||
      n.groupId !== undefined ||
      !n.width ||
      !n.height ||
      !n.text.trim() ||
      n.text.length > 256 ||
      n.text.includes("\0") ||
      (g.kind !== "ordinary" && g.kind !== "container") ||
      typeof g.collapsed !== "boolean" ||
      (g.kind === "ordinary" && g.collapsed) ||
      !["clear", "tinted"].includes(g.background) ||
      !["solid", "dashed"].includes(g.border)
    )
      return false;
    frames.add(n.id);
  }
  return nodes.every((n) => n.groupId === undefined || frames.has(n.groupId));
}
export function groupSelection(
  nodes: readonly TextNode[],
  ids: ReadonlySet<string>,
) {
  const result = new Set(ids);
  const ordinary = new Set(
    nodes.filter((n) => n.group?.kind === "ordinary").map((n) => n.id),
  );
  for (const n of nodes)
    if (ids.has(n.id) && n.groupId && ordinary.has(n.groupId))
      result.add(n.groupId);
  for (const n of nodes)
    if (n.groupId && result.has(n.groupId)) result.add(n.id);
  return result;
}
function member(n: TextNode, id?: string): TextNode {
  if (n.groupId === id) return n;
  const copy = { ...n };
  delete copy.groupId;
  return id ? { ...copy, groupId: id } : copy;
}
function dimensions(n: TextNode, m?: Measurements) {
  const size = m?.get(n.id);
  return {
    width: n.width ?? size?.width ?? 330,
    height: n.height ?? size?.height ?? 120,
  };
}
export function changeGroup(nodes: readonly TextNode[], c: GroupCommand) {
  if (c.type === "group") {
    const children = nodes.filter((n) => c.ids.has(n.id));
    if (
      children.length < (c.kind === "ordinary" ? 2 : 1) ||
      children.some((n) => n.group || n.groupId) ||
      children.length !== c.ids.size
    )
      return nodes;
    if (!c.id.trim() || nodes.some((n) => n.id === c.id))
      throw new RangeError("Invalid group ID");
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity;
    for (const n of children) {
      const { width, height } = dimensions(n, c.measured);
      const { x, y } = n.position;
      left = Math.min(left, x - width / 2 - 24);
      right = Math.max(right, x + width / 2 + 24);
      top = Math.min(top, y - height / 2 - 52);
      bottom = Math.max(bottom, y + height / 2 + 24);
    }
    if (right - left > 16384 || bottom - top > 16384) return nodes;
    const frame: TextNode = {
      id: c.id,
      text: c.text,
      position: { x: (left + right) / 2, y: (top + bottom) / 2 },
      width: right - left,
      height: bottom - top,
      group: {
        kind: c.kind,
        collapsed: false,
        background: c.kind === "ordinary" ? "clear" : "tinted",
        border: c.kind === "ordinary" ? "dashed" : "solid",
      },
    };
    return [
      ...nodes.map((n) => (c.ids.has(n.id) ? member(n, c.id) : n)),
      frame,
    ];
  }
  if (c.type === "ungroup")
    return nodes
      .filter((n) => n.id !== c.id || !n.group)
      .map((n) => (n.groupId === c.id ? member(n) : n));
  return nodes.map((n) =>
    n.id === c.id &&
    n.group?.kind === "container" &&
    Object.entries(c.patch).some(([k, v]) => n.group?.[k as keyof Group] !== v)
      ? { ...n, group: { ...n.group, ...c.patch } }
      : n,
  );
}

// T23 supplies absolute centres for directly dragged nodes. A frame delta wins over its children.
export function groupMove(
  nodes: readonly TextNode[],
  positions: ReadonlyMap<string, Point>,
) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const deltas = new Map<string, Point>();
  for (const [id, p] of positions) {
    const n = byId.get(id);
    if (!n) throw new RangeError("Unknown node ID");
    const owner = n.group
      ? id
      : n.groupId && byId.get(n.groupId)?.group?.kind === "ordinary"
        ? n.groupId
        : undefined;
    if (owner && (owner === id || !deltas.has(owner)))
      deltas.set(owner, { x: p.x - n.position.x, y: p.y - n.position.y });
  }
  const containers = nodes
    .filter(
      (n) =>
        n.group?.kind === "container" &&
        !n.group.collapsed &&
        !deltas.has(n.id),
    )
    .reverse();
  return nodes.map((n) => {
    const d = deltas.get(n.groupId ?? n.id);
    const position = d
      ? { x: n.position.x + d.x, y: n.position.y + d.y }
      : positions.get(n.id);
    if (
      !position ||
      (position.x === n.position.x && position.y === n.position.y)
    )
      return n;
    const moved = { ...n, position };
    if (d) return moved;
    const target = containers.find(
      (f) =>
        Math.abs(position.x - f.position.x) <= f.width! / 2 &&
        Math.abs(position.y - f.position.y) <= f.height! / 2,
    );
    return member(moved, target?.id);
  });
}
export function scaleGroup(
  nodes: readonly TextNode[],
  frame: TextNode,
  width: number,
  height: number,
  position: Point,
  measured?: Measurements,
) {
  const sx = width / frame.width!,
    sy = height / frame.height!;
  return nodes.map((n) => {
    if (n.id === frame.id) return { ...n, width, height, position };
    if (n.groupId !== frame.id) return n;
    const size = dimensions(n, measured);
    return {
      ...n,
      position: {
        x: position.x + (n.position.x - frame.position.x) * sx,
        y: position.y + (n.position.y - frame.position.y) * sy,
      },
      width: size.width * sx,
      height: size.height * sy,
    };
  });
}
