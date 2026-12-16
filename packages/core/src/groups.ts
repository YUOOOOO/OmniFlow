import type { Point, TextNode } from "./index";
export const containerMinimum = { width: 378, height: 196 } as const;
export type Group = Readonly<{
  kind: "ordinary" | "container";
  layout?: "free" | "horizontal" | "vertical" | "grid";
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
  | {
      type: "configure";
      id: string;
      measured?: Measurements;
      patch: Partial<Omit<Group, "kind">>;
    };

export function validGroups(nodes: readonly TextNode[]) {
  const frames = new Set<string>();
  for (const n of nodes) {
    if (n.group === undefined) continue;
    const g = n.group;
    if (
      !g ||
      typeof g !== "object" ||
      Array.isArray(g) ||
      Object.keys(g).length !== ("layout" in g ? 5 : 4) ||
      ("layout" in g &&
        (g.kind !== "container" ||
          !["free", "horizontal", "vertical", "grid"].includes(g.layout!))) ||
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
function memberBounds(children: readonly TextNode[], measured?: Measurements) {
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (const n of children) {
    const { width, height } = dimensions(n, measured);
    const { x, y } = n.position;
    left = Math.min(left, x - width / 2 - 24);
    right = Math.max(right, x + width / 2 + 24);
    top = Math.min(top, y - height / 2 - 52);
    bottom = Math.max(bottom, y + height / 2 + 24);
  }

  return {
    position: { x: (left + right) / 2, y: (top + bottom) / 2 },
    width: Math.max(180, right - left),
    height: Math.max(110, bottom - top),
  };
}

// Expand only deficient sides. Keep the document immutable when projecting old layouts.
export function paddedContainers(
  nodes: readonly TextNode[],
  measured?: Measurements,
  only?: ReadonlySet<string>,
) {
  const children = new Map<string, TextNode[]>();
  for (const n of nodes) {
    if (!n.groupId || (only && !only.has(n.groupId))) continue;
    const list = children.get(n.groupId) ?? [];
    list.push(n);
    children.set(n.groupId, list);
  }
  return nodes.map((f) => {
    const members = children.get(f.id);
    if (
      f.group?.kind !== "container" ||
      f.group.collapsed ||
      (only && !only.has(f.id))
    )
      return f;
    const b = members
      ? memberBounds(members, measured)
      : { position: f.position, width: 0, height: 0 };
    const dx = b.position.x - f.position.x,
      dy = b.position.y - f.position.y;
    const dw = (b.width - f.width!) / 2,
      dh = (b.height - f.height!) / 2;
    const left = Math.max(0, dw - dx),
      right = Math.max(0, dw + dx);
    const top = Math.max(0, dh - dy),
      bottom = Math.max(0, dh + dy);
    const width = Math.max(containerMinimum.width, f.width! + left + right);
    const height = Math.max(containerMinimum.height, f.height! + top + bottom);
    if (width - f.width! < 1e-8 && height - f.height! < 1e-8) return f;
    return {
      ...f,
      width,
      height,
      position: {
        x: f.position.x + (right - left) / 2,
        y: f.position.y + (bottom - top) / 2,
      },
    };
  });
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
    const bounds = memberBounds(children, c.measured);
    if (bounds.width > 16384 || bounds.height > 16384) return nodes;
    const frame: TextNode = {
      id: c.id,
      text: c.text,
      ...bounds,
      group: {
        kind: c.kind,
        collapsed: false,
        background: c.kind === "ordinary" ? "clear" : "tinted",
        border: c.kind === "ordinary" ? "dashed" : "solid",
      },
    };
    const grouped = [
      ...nodes.map((n) => (c.ids.has(n.id) ? member(n, c.id) : n)),
      frame,
    ];
    return paddedContainers(grouped, c.measured, new Set([frame.id]));
  }
  if (c.type === "ungroup")
    return nodes
      .filter((n) => n.id !== c.id || !n.group)
      .map((n) => (n.groupId === c.id ? member(n) : n));
  const configured = nodes.map((n) =>
    n.id === c.id &&
    n.group?.kind === "container" &&
    Object.entries(c.patch).some(([k, v]) => n.group?.[k as keyof Group] !== v)
      ? { ...n, group: { ...n.group, ...c.patch } }
      : n,
  );
  return c.patch.layout &&
    nodes.some((n) => n.id === c.id && n.group?.layout !== c.patch.layout)
    ? arrangeContainers(configured, new Set([c.id]), c.measured)
    : configured;
}
export type InsertLine = { x1: number; y1: number; x2: number; y2: number };
function readingOrder(a: TextNode, b: TextNode) {
  return a.position.y - b.position.y || a.position.x - b.position.x;
}
function insertion(
  frame: TextNode,
  fixed: TextNode[],
  point: Point,
  measured?: Measurements,
  lines?: Map<string, InsertLine>,
) {
  const vertical = frame.group?.layout === "vertical";
  const left = frame.position.x - frame.width! / 2 + 24,
    top = frame.position.y - frame.height! / 2 + 52;
  let index = 0;
  if (fixed.length) {
    let nearest = 0,
      distance = Infinity;
    for (const [i, n] of fixed.entries()) {
      const dx = point.x - n.position.x,
        dy = point.y - n.position.y;
      const d = vertical
        ? Math.abs(dy)
        : frame.group?.layout === "horizontal"
          ? Math.abs(dx)
          : Math.hypot(dx, dy);
      if (d < distance) {
        nearest = i;
        distance = d;
      }
    }
    const n = fixed[nearest],
      size = dimensions(n, measured);
    const after = vertical ? point.y >= n.position.y : point.x >= n.position.x;
    index = nearest + Number(after);
    const edge = after ? 1 : -1;
    const x = n.position.x + edge * (size.width / 2 + 12),
      y = n.position.y + edge * (size.height / 2 + 12);
    lines?.set(
      frame.id,
      vertical
        ? { x1: left, x2: left + frame.width! - 48, y1: y, y2: y }
        : {
            x1: x,
            x2: x,
            y1: n.position.y - size.height / 2,
            y2: n.position.y + size.height / 2,
          },
    );
  } else
    lines?.set(
      frame.id,
      vertical
        ? { x1: left, x2: left + frame.width! - 48, y1: top, y2: top }
        : { x1: left, x2: left, y1: top, y2: top + frame.height! - 76 },
    );
  return index;
}

// Rows share a centre line, so persisted positions also encode reading order.
export function arrangeContainers(
  nodes: readonly TextNode[],
  ids: ReadonlySet<string>,
  measured?: Measurements,
  incoming = new Set<string>(),
) {
  const updates = new Map<string, TextNode>();
  for (const frame of nodes) {
    const mode = frame.group?.layout;
    if (!mode || mode === "free" || !ids.has(frame.id)) continue;
    const members = nodes
      .filter((n) => n.groupId === frame.id)
      .sort(readingOrder);
    const ordered = members.filter((n) => !incoming.has(n.id));
    const moving = members.filter((n) => incoming.has(n.id));
    if (moving.length)
      ordered.splice(
        insertion(frame, ordered, moving[0].position, measured),
        0,
        ...moving,
      );
    const columns =
      mode === "vertical"
        ? 1
        : mode === "grid"
          ? Math.ceil(Math.sqrt(ordered.length))
          : ordered.length;
    const widths = Array<number>(columns).fill(0),
      heights = Array<number>(Math.ceil(ordered.length / (columns || 1))).fill(
        0,
      );
    for (const [i, n] of ordered.entries()) {
      const size = dimensions(n, measured),
        col = i % columns,
        row = Math.floor(i / columns);
      widths[col] = Math.max(widths[col], size.width);
      heights[row] = Math.max(heights[row], size.height);
    }
    const left = frame.position.x - frame.width! / 2,
      top = frame.position.y - frame.height! / 2;
    let x = left + 24,
      y = top + 52;
    const xs = widths.map((w) => {
      const center = x + w / 2;
      x += w + 24;
      return center;
    });
    const ys = heights.map((h) => {
      const center = y + h / 2;
      y += h + 24;
      return center;
    });
    const width = Math.max(containerMinimum.width, x - left),
      height = Math.max(containerMinimum.height, y - top);
    updates.set(frame.id, {
      ...frame,
      width,
      height,
      position: { x: left + width / 2, y: top + height / 2 },
    });
    for (const [i, n] of ordered.entries())
      updates.set(n.id, {
        ...n,
        position: { x: xs[i % columns], y: ys[Math.floor(i / columns)] },
      });
  }
  return nodes.map((n) => updates.get(n.id) ?? n);
}

// T23 supplies absolute centres for directly dragged nodes. A frame delta wins over its children.
export function groupMove(
  nodes: readonly TextNode[],
  positions: ReadonlyMap<string, Point>,
  measured?: Measurements,
  preview = false,
  dropTargets?: Set<string>,
  lines?: Map<string, InsertLine>,
) {
  // Use the same pre-drag frame as the renderer, never the growing preview.
  const original = nodes;
  nodes = paddedContainers(nodes, measured);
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
  const containers =
    preview && !dropTargets
      ? []
      : nodes
          .filter(
            (n) =>
              n.group?.kind === "container" &&
              !n.group.collapsed &&
              !n.hidden &&
              !n.locked &&
              !deltas.has(n.id),
          )
          .reverse();
  const automatic = new Map(
    containers
      .filter((f) => f.group?.layout && f.group.layout !== "free")
      .map((f) => [f.id, f]),
  );
  const affected = new Set<string>();
  const pending = new Set<string>();
  const result = nodes.map((n) => {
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
    if (d || (preview && !dropTargets)) return moved;
    const target = containers.find(
      (f) =>
        Math.abs(position.x - f.position.x) <= f.width! / 2 &&
        Math.abs(position.y - f.position.y) <= f.height! / 2,
    );
    if (n.groupId && automatic.has(n.groupId)) affected.add(n.groupId);
    if (target && automatic.has(target.id)) {
      affected.add(target.id);
      pending.add(n.id);
    }
    if (preview) {
      if (target && target.id !== n.groupId) dropTargets?.add(target.id);
      return moved;
    }
    if (target) pending.add(n.id);
    return member(moved, target?.id);
  });
  if (preview) {
    if (lines)
      for (const id of affected) {
        const frame = automatic.get(id)!;
        const moving = result
          .filter(
            (n) =>
              pending.has(n.id) &&
              containers.find(
                (f) =>
                  Math.abs(n.position.x - f.position.x) <= f.width! / 2 &&
                  Math.abs(n.position.y - f.position.y) <= f.height! / 2,
              )?.id === id,
          )
          .sort(readingOrder);
        if (moving.length)
          insertion(
            frame,
            nodes
              .filter((n) => n.groupId === id && !positions.has(n.id))
              .sort(readingOrder),
            moving[0].position,
            measured,
            lines,
          );
      }
    return result;
  }
  // Classify the whole batch before placement. Moving siblings vacate their old slots.
  const frames = new Map(containers.map((f) => [f.id, f]));
  const occupied = new Map<string, TextNode[]>();
  for (const [index, n] of result.entries()) {
    if (!n.groupId || automatic.has(n.groupId) || !pending.has(n.id)) continue;
    const frame = frames.get(n.groupId)!;
    const fixed =
      occupied.get(frame.id) ??
      result.filter((m) => m.groupId === frame.id && !pending.has(m.id));
    const placement = placeMember(frame, n, fixed, measured, byId);
    if (!placement) return original.slice();
    result[index] = placement.node;
    fixed.push(placement.node);
    occupied.set(frame.id, fixed);
    frames.set(frame.id, placement.frame);
  }
  // A source can also receive members. Fit only after all placements are final.
  const sources = new Set<string>();
  for (const n of result) {
    const source = byId.get(n.id)?.groupId;
    if (source && source !== n.groupId && frames.has(source))
      sources.add(source);
  }
  for (const id of sources) {
    if (automatic.has(id)) continue;
    const frame = frames.get(id)!;
    const children = occupied.get(id) ?? result.filter((n) => n.groupId === id);
    const bounds = children.length
      ? memberBounds(children, measured)
      : {
          ...containerMinimum,
          position: {
            x: frame.position.x - (frame.width! - containerMinimum.width) / 2,
            y: frame.position.y - (frame.height! - containerMinimum.height) / 2,
          },
        };
    if (bounds.width > 16384 || bounds.height > 16384) return original.slice();
    frames.set(id, { ...frame, ...bounds });
  }
  // Apply the same minimum bounds as the renderer, including small cards.
  const fitted = paddedContainers(
    result.map((n) => frames.get(n.id) ?? n),
    measured,
    new Set([...sources, ...occupied.keys()]),
  );
  const changed = arrangeContainers(fitted, affected, measured, pending).map(
    (n, i) => (n === nodes[i] && !occupied.has(n.id) ? original[i] : n),
  );
  return changed.some((n) => n.group && (n.width! > 16384 || n.height! > 16384))
    ? original.slice()
    : changed;
}

function placeMember(
  frame: TextNode,
  node: TextNode,
  fixed: TextNode[],
  measured: Measurements | undefined,
  before: ReadonlyMap<string, TextNode>,
) {
  const { width, height } = dimensions(node, measured);
  const left = frame.position.x - frame.width! / 2;
  const right = left + frame.width!;
  const top = frame.position.y - frame.height! / 2;
  const bottom = top + frame.height!;
  const padX = width / 2 + 24,
    padY = height / 2 + 24;
  const header = height / 2 + 52;
  const p = node.position;
  // The nearest feasible centre lies on the requested axes or obstacle edges.
  const xs = new Set([p.x, left + padX, right - padX]);
  const ys = new Set([p.y, top + header, bottom - padY]);
  const sameGroup = before.get(node.id)?.groupId === frame.id;
  const blocked = fixed.map((m) => {
    const size = dimensions(m, measured);
    const dx = size.width / 2 + padX,
      dy = size.height / 2 + padY;
    const { x, y } = m.position;
    xs.add(x + dx).add(x - dx);
    ys.add(y + dy).add(y - dy);
    const sibling = sameGroup && before.get(m.id)?.groupId === frame.id;
    return { x, y, dx, dy, sibling };
  });
  let best: { node: TextNode; frame: TextNode } | undefined;
  let distance = Infinity,
    growing = true;
  for (const x of xs)
    for (const y of ys) {
      const l = Math.min(left, x - padX),
        r = Math.max(right, x + padX);
      const t = Math.min(top, y - header),
        b = Math.max(bottom, y + padY);
      if (r - l > 16384 || b - t > 16384) continue;
      const grow = l < left || r > right || t < top || b > bottom;
      const d = (x - p.x) ** 2 + (y - p.y) ** 2;
      if ((grow && !growing) || (grow === growing && d >= distance)) continue;
      if (
        blocked.some((o) => {
          // Only existing siblings may keep a tight, non-overlapping snapped drop.
          const allowance = !d && o.sibling ? 24 : 0;
          return (
            Math.abs(x - o.x) < o.dx - allowance - 1e-8 &&
            Math.abs(y - o.y) < o.dy - allowance - 1e-8
          );
        })
      )
        continue;
      best = {
        node: { ...node, position: { x, y } },
        frame: grow
          ? {
              ...frame,
              position: { x: (l + r) / 2, y: (t + b) / 2 },
              width: r - l,
              height: b - t,
            }
          : frame,
      };
      if (!d) return best;
      growing = grow;
      distance = d;
    }
  return best;
}
export function scaleGroup(
  nodes: readonly TextNode[],
  frame: TextNode,
  width: number,
  height: number,
  position: Point,
  measured?: Measurements,
) {
  if (frame.group?.kind === "container") {
    width = Math.max(width, containerMinimum.width);
    height = Math.max(height, containerMinimum.height);
  }
  const sx = width / frame.width!,
    sy = height / frame.height!;
  const scaled = nodes.map((n) => {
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
  return paddedContainers(scaled, measured, new Set([frame.id]));
}
