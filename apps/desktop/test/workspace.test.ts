import { afterEach, beforeEach, expect, test } from "vitest";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { applyTextCommand } from "@omniflow/core";
import { WorkspaceStore } from "../src/main/workspace-store";
import { navigation } from "../src/main/validation";

let root: string, folder: string, store: WorkspaceStore;
const defaults = { zh: true, background: "dots" } as const;
const start = { type: "start", ...defaults } as const;
const create = { type: "create", ...defaults } as const;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "omniflow-unit-"));
  folder = join(root, "项目");
  mkdirSync(folder);
  store = new WorkspaceStore(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));

test("reopens last workspace and canvas with independent history, geometry and background", () => {
  const first = store.navigate(start)!.document;
  const second = store.navigate({
    type: "newCanvas",
    zh: false,
    background: "grid",
  })!.document;
  expect(second.canvasId).not.toBe(first.canvasId);
  let h = applyTextCommand(second.history, {
    type: "move",
    positions: new Map([["sample", { x: -37, y: 2.5 }]]),
  });
  h = applyTextCommand(h, { type: "edit", id: "sample", text: "草稿" });
  h = applyTextCommand(h, { type: "rename", name: "笔记" });
  h = applyTextCommand(h, { type: "undo" });
  expect(store.save({ ...second, history: h, background: "solid" })).toBe(1);
  const other = store.navigate(create, folder)!.document;
  expect(new WorkspaceStore(root).navigate(start)!.document).toEqual(other);
  const reopened = store.navigate({
    type: "workspace",
    id: first.workspaceId,
  })!.document;
  expect(reopened).toEqual({
    ...second,
    history: h,
    background: "solid",
    revision: 1,
  });
  expect(
    applyTextCommand(reopened.history, { type: "redo" }).current.name,
  ).toBe("笔记");
  expect(
    store.navigate({ type: "canvas", id: first.canvasId })!.document,
  ).toEqual(first);
});
test("rejects stale writers, inactive documents and malformed IPC without overwriting", () => {
  const doc = store.navigate(start)!.document;
  const concurrent = new WorkspaceStore(root);
  concurrent.navigate(start);
  for (const value of [
    null,
    { ...doc, revision: -1 },
    { ...doc, revision: 1 },
    { ...doc, background: "unknown" },
    { ...doc, path: folder },
    { ...doc, workspaceId: "unknown" },
    { ...doc, canvasId: "unknown" },
    ...[
      { ...doc.history.current, id: "foreign" },
      {
        ...doc.history.current,
        nodes: [...doc.history.current.nodes, ...doc.history.current.nodes],
      },
      {
        ...doc.history.current,
        nodes: [{ id: "x", text: "", position: { x: Infinity, y: 0 } }],
      },
    ].map((canvas) => ({
      ...doc,
      history: { ...doc.history, past: [canvas] },
    })),
  ])
    expect(() => store.save(value)).toThrow();
  expect(() => navigation({ type: "open", path: folder })).toThrow();
  expect(() =>
    navigation({ type: "newCanvas", zh: true, background: "unknown" }),
  ).toThrow();
  store.save({ ...doc, background: "solid" });
  expect(() => concurrent.save(doc)).toThrow("conflict");
  expect(() => store.save(doc)).toThrow("conflict");
  store.navigate(create, folder);
  expect(() => store.save({ ...doc, revision: 1 })).toThrow();
  expect(
    store.navigate({ type: "workspace", id: doc.workspaceId })!.document
      .background,
  ).toBe("solid");
});
test("open never initializes; create refuses existing metadata and preserves unrelated files", () => {
  const file = join(folder, "original");
  writeFileSync(file, "untouched");
  expect(store.navigate({ type: "open" })).toBeNull();
  expect(() => store.navigate({ type: "open" }, folder)).toThrow();
  const doc = store.navigate(create, folder)!.document;
  expect(() => store.navigate(create, folder)).toThrow("exists");
  expect(store.navigate({ type: "open" }, folder)!.document).toEqual(doc);
  expect(readFileSync(file, "utf8")).toBe("untouched");
  const db = new DatabaseSync(join(folder, ".omniflow", "workspace.db"));
  try {
    db.exec("PRAGMA user_version=99");
  } finally {
    db.close();
  }
  expect(() => store.save(doc)).toThrow("version");
  expect(() => store.navigate({ type: "open" }, folder)).toThrow("version");
});
test("rejects redirected metadata and swapped databases, retries without advancing revision", () => {
  const doc = store.navigate(start)!.document;
  const dir = join(root, "default-workspace", ".omniflow");
  symlinkSync(dir, join(folder, ".omniflow"), "junction");
  expect(() => store.navigate({ type: "open" }, folder)).toThrow();
  const file = join(dir, "workspace.db");
  renameSync(file, file + ".saved");
  expect(() => store.save(doc)).toThrow();
  const db = new DatabaseSync(file);
  try {
    db.exec(
      "PRAGMA user_version=1; CREATE TABLE workspace(id TEXT); INSERT INTO workspace VALUES('unrelated')",
    );
  } finally {
    db.close();
  }
  expect(() => store.save(doc)).toThrow("invalid");
  renameSync(file, file + ".other");
  renameSync(file + ".saved", file);
  expect(store.save(doc)).toBe(1);
});
test("a missing recent directory falls back without recreating it", () => {
  const doc = store.navigate(start)!.document;
  store.navigate(create, folder);
  renameSync(folder, folder + "-offline");
  expect(new WorkspaceStore(root).navigate(start)).toMatchObject({
    fallback: true,
    document: doc,
  });
  expect(() => readFileSync(folder)).toThrow(/ENOENT/);
});

test("search snapshots exclude undo history, active canvas and foreign workspaces", () => {
  const first = store.navigate(start)!.document;
  const edited = applyTextCommand(first.history, {
    type: "edit",
    id: "sample",
    text: "old phrase",
  });
  store.save({
    ...first,
    history: applyTextCommand(edited, {
      type: "edit",
      id: "sample",
      text: "title\nneedle",
    }),
  });
  store.navigate({ type: "newCanvas", ...defaults });
  const result = store.search(first.workspaceId);
  expect(result).toHaveLength(1);
  expect(result[0].id).toBe(first.canvasId);
  expect(result[0].nodes[0].text).toContain("needle");
  expect(JSON.stringify(result)).not.toContain("old phrase");
  expect(() => store.search("wrong")).toThrow();
});

test("recover a deleted card in a separate canvas after restart", () => {
  const doc = store.navigate(start)!.document;
  expect(store.snapshots(doc.canvasId)).toEqual([]);
  const history = applyTextCommand(doc.history, {
    type: "remove",
    ids: new Set(["sample"]),
  });
  store.save({ ...doc, history });
  const reopened = new WorkspaceStore(root);
  reopened.navigate(start);
  const [snapshot] = reopened.snapshots(doc.canvasId);
  const copy = reopened.navigate({
    type: "recover",
    id: snapshot.id,
    zh: true,
  })!.document;
  expect(copy.canvasId).not.toBe(doc.canvasId);
  expect(copy.history.current.nodes).toEqual(doc.history.current.nodes);
  expect(
    reopened.navigate({ type: "canvas", id: doc.canvasId })!.document.history
      .current,
  ).toEqual(history.current);
});

test("rename another canvas without switching, reopen and undo", () => {
  const original = store.navigate(start)!.document;
  const active = store.navigate({ type: "newCanvas", ...defaults })!.document;
  const request = {
    type: "renameCanvas",
    workspaceId: active.workspaceId,
    id: original.canvasId,
    previous: original.history.current.name,
    name: "新名称",
  } as const;
  expect(store.navigate(request)!.document.canvasId).toBe(active.canvasId);
  expect(() => store.navigate({ ...request, name: "stale" })).toThrow();
  const fresh = new WorkspaceStore(root);
  fresh.navigate(start);
  const changed = fresh.navigate({
    type: "canvas",
    id: original.canvasId,
  })!.document;
  expect(changed.history.current.name).toBe("新名称");
  expect(applyTextCommand(changed.history, { type: "undo" }).current).toEqual(
    original.history.current,
  );
});
