import { validGroups, validDimension } from "@omniflow/core";
import {
  patterns,
  type Pattern,
  type DocumentState,
  type Failure,
  type Navigation,
} from "../workspace";

export class WorkspaceError extends Error {
  constructor(readonly code: Failure) {
    super(code);
  }
}
export function check(
  condition: unknown,
  code: Failure = "invalid",
): asserts condition {
  if (!condition) throw new WorkspaceError(code);
}
export function record(value: unknown): value is Record<string, unknown> {
  return (
    !!value &&
    typeof value === "object" &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}
export function identifier(value: unknown): value is string {
  return typeof value === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
}
export function pattern(value: unknown): value is Pattern {
  return patterns.some((item) => item === value);
}
export function name(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 256 &&
    !!value.trim() &&
    !value.includes("\0")
  );
}
export function navigation(value: unknown): asserts value is Navigation {
  check(record(value));
  switch (value.type) {
    case "start":
    case "newCanvas":
    case "create":
      return check(
        Object.keys(value).length === 3 &&
          typeof value.zh === "boolean" &&
          pattern(value.background),
      );
    case "workspaceLines":
      return check(
        Object.keys(value).length === 4 &&
          identifier(value.workspaceId) &&
          (value.value === null || typeof value.value === "boolean") &&
          (value.previous === null || typeof value.previous === "boolean"),
      );
    case "renameCanvas":
      return check(
        Object.keys(value).length === 5 &&
          identifier(value.workspaceId) &&
          identifier(value.id) &&
          name(value.previous) &&
          name(value.name),
      );
    case "recover":
      return check(
        Object.keys(value).length === 3 &&
          identifier(value.id) &&
          typeof value.zh === "boolean",
      );
    case "open":
      return check(Object.keys(value).length === 1);
    case "workspace":
    case "canvas":
      return check(Object.keys(value).length === 2 && identifier(value.id));
    default:
      throw new WorkspaceError("invalid");
  }
}
export function validateDocument(
  value: unknown,
): asserts value is DocumentState {
  check(
    record(value) &&
      Object.keys(value).length === 5 &&
      identifier(value.workspaceId) &&
      identifier(value.canvasId) &&
      pattern(value.background),
  );
  check(
    typeof value.revision === "number" &&
      Number.isSafeInteger(value.revision) &&
      value.revision >= 0 &&
      value.revision < Number.MAX_SAFE_INTEGER,
  );
  const h = value.history;
  check(
    record(h) &&
      Object.keys(h).length === 3 &&
      Array.isArray(h.past) &&
      Array.isArray(h.future),
  );
  for (const canvas of [h.current, ...h.past, ...h.future]) {
    check(
      record(canvas) &&
        Object.keys(canvas).length === 3 &&
        canvas.id === value.canvasId &&
        name(canvas.name) &&
        Array.isArray(canvas.nodes),
    );
    const ids = new Set<string>();
    for (const node of canvas.nodes) {
      check(
        record(node) &&
          Object.keys(node).every((key) =>
            [
              "app",
              "id",
              "position",
              "text",
              "width",
              "height",
              "group",
              "groupId",
              "hidden",
              "locked",
            ].includes(key),
          ) &&
          (node.app === undefined ||
            (!node.group &&
              record(node.app) &&
              typeof node.app.type === "string" &&
              node.app.type.length > 0 &&
              (node.app.type !== "notes" ||
                node.app.version !== 1 ||
                node.app.ruled === undefined ||
                typeof node.app.ruled === "boolean") &&
              Number.isSafeInteger(node.app.version))) &&
          (node.hidden === undefined || typeof node.hidden === "boolean") &&
          (node.locked === undefined || typeof node.locked === "boolean") &&
          validDimension(node.width) &&
          validDimension(node.height) &&
          identifier(node.id) &&
          !ids.has(node.id) &&
          typeof node.text === "string",
      );
      ids.add(node.id);
      const p = node.position;
      check(
        record(p) &&
          Object.keys(p).length === 2 &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.y),
      );
    }
    check(validGroups(canvas.nodes));
  }
}
