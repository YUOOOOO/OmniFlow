import type { TextNode, Measurements } from "./index";
export type LayerAction =
  "front" | "back" | "raise" | "lower" | "lock" | "unlock" | "hide" | "show";
export type Arrangement =
  | "left"
  | "center"
  | "right"
  | "top"
  | "middle"
  | "bottom"
  | "spaceX"
  | "spaceY"
  | "width"
  | "height"
  | "size"
  | "grid";
export type SelectionCommand = { ids: ReadonlySet<string> } & (
  | { type: "layer"; action: LayerAction }
  | { type: "arrange"; action: Arrangement; measured?: Measurements }
);
export function layerState(nodes: readonly TextNode[]) {
  const locked = new Set<string>(),
    hidden = new Set<string>();
  for (const n of nodes) {
    if (n.locked) locked.add(n.id);
    if (n.hidden) hidden.add(n.id);
  }
  for (const n of nodes) {
    if (!n.groupId) continue;
    if (locked.has(n.groupId)) locked.add(n.id);
    if (hidden.has(n.groupId)) hidden.add(n.id);
  }
  return { locked, hidden };
}
export function layerOrder(nodes: readonly TextNode[]) {
  const children = new Map<string, TextNode[]>();
  for (const n of nodes)
    if (n.groupId) {
      const list = children.get(n.groupId) ?? [];
      list.push(n);
      children.set(n.groupId, list);
    }
  return nodes
    .filter((n) => !n.groupId)
    .flatMap((n) => [n, ...(children.get(n.id) ?? [])]);
}
export function changeLayer(
  nodes: readonly TextNode[],
  ids: ReadonlySet<string>,
  action: LayerAction,
) {
  const chosen = (n: TextNode) =>
    ids.has(n.id) && !(n.groupId && ids.has(n.groupId));
  if (
    action === "lock" ||
    action === "unlock" ||
    action === "hide" ||
    action === "show"
  ) {
    const field =
      action === "lock" || action === "unlock" ? "locked" : "hidden";
    const enabled = action === "lock" || action === "hide";
    return nodes.map((n) => {
      if (!(enabled ? chosen(n) : ids.has(n.id)) || !!n[field] === enabled)
        return n;
      const copy = { ...n };
      if (enabled) copy[field] = true;
      else delete copy[field];
      return copy;
    });
  }
  const siblings = new Map<string | undefined, number[]>();
  nodes.forEach((n, i) => {
    const indices = siblings.get(n.groupId) ?? [];
    indices.push(i);
    siblings.set(n.groupId, indices);
  });
  const result = nodes.slice();
  for (const indices of siblings.values()) {
    if (action === "back" || action === "lower") indices.reverse();
    const list = indices.map((i) => nodes[i]);
    if (action === "front" || action === "back")
      list.sort((a, b) => Number(chosen(a)) - Number(chosen(b)));
    else
      for (let i = list.length - 2; i >= 0; i--)
        if (chosen(list[i]) && !chosen(list[i + 1]))
          [list[i], list[i + 1]] = [list[i + 1], list[i]];
    indices.forEach((index, i) => {
      result[index] = list[i];
    });
  }
  return result;
}
export function arrangeSelection(
  nodes: readonly TextNode[],
  command: Extract<SelectionCommand, { type: "arrange" }>,
) {
  const { ids, action, measured } = command;
  const items = nodes
    .filter((n) => ids.has(n.id))
    .map((n) => ({
      node: n,
      width: n.width ?? measured?.get(n.id)?.width ?? 330,
      height: n.height ?? measured?.get(n.id)?.height ?? 120,
      ...n.position,
    }));
  if (
    items.length < 2 ||
    items.some((i) => i.node.group || i.node.groupId !== items[0].node.groupId)
  )
    return nodes;
  const parent = nodes.find((n) => n.id === items[0].node.groupId)?.group;
  if (
    parent &&
    (parent.kind === "ordinary" ||
      parent.collapsed ||
      (parent.layout && parent.layout !== "free"))
  )
    return nodes;
  const left = Math.min(...items.map((i) => i.x - i.width / 2)),
    right = Math.max(...items.map((i) => i.x + i.width / 2)),
    top = Math.min(...items.map((i) => i.y - i.height / 2)),
    bottom = Math.max(...items.map((i) => i.y + i.height / 2));
  const width = Math.max(...items.map((i) => i.width)),
    height = Math.max(...items.map((i) => i.height));
  if (action === "spaceX" || action === "spaceY") {
    if (items.length < 3) return nodes;
    const horizontal = action === "spaceX",
      axis = horizontal ? "x" : "y",
      size = horizontal ? "width" : "height";
    items.sort((a, b) => a[axis] - b[axis]);
    let cursor = horizontal ? left : top;
    const gap = Math.max(
      0,
      ((horizontal ? right : bottom) -
        cursor -
        items.reduce((total, i) => total + i[size], 0)) /
        (items.length - 1),
    );
    for (const item of items) {
      item[axis] = cursor + item[size] / 2;
      cursor += item[size] + gap;
    }
  }
  if (action === "grid") items.sort((a, b) => a.y - b.y || a.x - b.x);
  const cols = Math.ceil(Math.sqrt(items.length)),
    updates = new Map<string, TextNode>();
  items.forEach(({ node, x, y, width: w, height: h }, index) => {
    if (action === "left") x = left + w / 2;
    if (action === "right") x = right - w / 2;
    if (action === "center") x = (left + right) / 2;
    if (action === "top") y = top + h / 2;
    if (action === "bottom") y = bottom - h / 2;
    if (action === "middle") y = (top + bottom) / 2;
    if (action === "grid") {
      x = left + width / 2 + (index % cols) * (width + 24);
      y = top + height / 2 + Math.floor(index / cols) * (height + 24);
    }
    const next = { ...node, position: { x, y } };
    if (action === "size" || action === "width") next.width = width;
    if (action === "size" || action === "height") next.height = height;
    if (
      x !== node.position.x ||
      y !== node.position.y ||
      next.width !== node.width ||
      next.height !== node.height
    )
      updates.set(node.id, next);
  });
  return nodes.map((n) => updates.get(n.id) ?? n);
}
