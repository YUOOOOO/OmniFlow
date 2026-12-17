import { test, expect } from "vitest";
import {
  mkdtempSync,
  cpSync,
  readFileSync,
  rmSync,
  mkdirSync,
  writeFileSync,
  readdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  applicationFor,
  applications,
  createInstance,
  applyTextCommand,
  legacyNodeKind,
} from "@omniflow/core";
import { WorkspaceStore } from "../src/main/workspace-store";
import { copyNodes, pasteNodes } from "../src/renderer/nodeClipboard";
const start = { type: "start", zh: true, background: "dots" } as const;
const fixture = join(import.meta.dirname, "fixtures/v1");
const expected = JSON.parse(
  readFileSync(join(fixture, "expected.json"), "utf8"),
);
function setup(onTestFinished: (fn: () => void) => void) {
  const root = mkdtempSync(join(tmpdir(), "of-compat-"));
  onTestFinished(() =>
    rmSync(root, { recursive: true, force: true, maxRetries: 3 }),
  );
  const path = join(root, "default-workspace");
  for (const name of ["workspace.db", "workspace.json"])
    cpSync(join(fixture, name), join(path, ".omniflow", name));
  const store = new WorkspaceStore(root);
  const session = store.navigate(start)!;
  expect(session.document).toEqual(expected);
  expect(session.canvases).toHaveLength(2);
  expect(readdirSync(path)).toEqual([".omniflow"]);
  return {
    root,
    store,
    doc: session.document,
    other: session.canvases[1].id,
    backups: join(path, ".omniflow-backups"),
  };
}
test("P17 history, snapshot, clipboard, restart and rollback", ({
  onTestFinished,
}) => {
  const { root, store, doc, other, backups } = setup(onTestFinished);
  expect(doc.history.current.nodes.map(legacyNodeKind)).toEqual([
    "input",
    "group",
    "input",
    "group",
    "input",
  ]);
  const undo = applyTextCommand(doc.history, { type: "undo" });
  expect(undo.current).not.toEqual(doc.history.current);
  expect(applyTextCommand(undo, { type: "redo" })).toEqual(doc.history);
  expect(
    applyTextCommand(doc.history, { type: "redo" }).current.nodes[0].text,
  ).toBe("未来");
  const snapshot = store.snapshots(doc.canvasId)[0];
  const history = applyTextCommand(doc.history, {
    type: "edit",
    id: "sample",
    text: "新内容",
  });
  store.save({ ...doc, history });
  const again = new WorkspaceStore(root);
  expect(again.navigate(start)!.document.history).toEqual(history);
  const restored = again.navigate({
    type: "recover",
    id: snapshot.id,
    zh: true,
  })!.document;
  expect(restored.canvasId).not.toBe(doc.canvasId);
  expect(restored.history.current.nodes).toEqual(doc.history.current.nodes);
  copyNodes(history.current.nodes);
  const target = again.navigate({ type: "canvas", id: other })!.document;
  const pasted = applyTextCommand(target.history, {
    type: "paste",
    nodes: pasteNodes(),
  });
  again.save({ ...target, history: pasted });
  expect(new WorkspaceStore(root).navigate(start)!.document.history).toEqual(
    pasted,
  );
  expect(readdirSync(backups)).toHaveLength(1);
  const rollback = join(root, "rollback");
  cpSync(
    join(backups, readdirSync(backups)[0]),
    join(rollback, "default-workspace"),
    { recursive: true },
  );
  expect(new WorkspaceStore(rollback).navigate(start)!.document).toEqual(
    expected,
  );
});
test("failed backup, abandoned staging and corrupt backup never replace source", ({
  onTestFinished,
}) => {
  const { root, store, doc, backups } = setup(onTestFinished);
  writeFileSync(backups, "blocked");
  expect(() => store.save(doc)).toThrow();
  expect(new WorkspaceStore(root).navigate(start)!.document).toEqual(expected);
  rmSync(backups);
  mkdirSync(join(backups, ".pending-test"), { recursive: true });
  store.save(doc);
  const backup = join(
    backups,
    "before-0.2-" + doc.workspaceId,
    ".omniflow",
    "workspace.db",
  );
  writeFileSync(backup, "corrupt");
  const retry = new WorkspaceStore(root);
  const current = retry.navigate(start)!.document;
  expect(() => retry.save(current)).toThrow();
  expect(new WorkspaceStore(root).navigate(start)!.document).toEqual({
    ...expected,
    revision: 3,
  });
});

test("P17 retains missing and future applications beside editable legacy text", ({
  onTestFinished,
}) => {
  const { root, store, doc } = setup(onTestFinished);
  const note = createInstance(applications[1], "note", { x: 1, y: 2 });
  const nodes = [
    { ...note, text: "草稿" },
    ...["third-party", "notes"].map((type, i) => ({
      ...note,
      id: "future" + i,
      groupId: "container",
      app: { type, version: 99, payload: { nested: [42] }, extra: "preserve" },
    })),
  ];
  const pasted = applyTextCommand(doc.history, { type: "paste", nodes });
  const history = applyTextCommand(pasted, {
    type: "edit",
    id: "sample",
    text: "邻居",
  });
  store.save({ ...doc, history });
  const current = new WorkspaceStore(root).navigate(start)!.document.history
    .current;
  expect(current.nodes.slice(-3)).toEqual(nodes);
  expect(current.nodes.slice(-3).map((n) => applicationFor(n.app)?.id)).toEqual(
    ["notes", undefined, undefined],
  );
});

test("P10/P17 workspace defaults survive reopening and reject stale writes", ({
  onTestFinished,
}) => {
  const { root, store, doc, backups, other } = setup(onTestFinished);
  const request = {
    type: "workspaceLines",
    workspaceId: doc.workspaceId,
    value: true,
    previous: null,
  } as const;
  const second = new WorkspaceStore(root);
  second.navigate(start);
  expect(() => store.navigate({ ...request, workspaceId: "wrong" })).toThrow();
  expect(store.navigate(request)?.workspaceLines).toBe(true);
  expect(() => second.navigate({ ...request, value: false })).toThrow(
    "conflict",
  );
  expect(new WorkspaceStore(root).navigate(start)?.workspaceLines).toBe(true);
  expect(store.navigate({ type: "canvas", id: other })?.workspaceLines).toBe(
    true,
  );
  expect(
    store.navigate({ ...request, previous: true, value: null })?.workspaceLines,
  ).toBeUndefined();
  expect(
    new WorkspaceStore(root).navigate(start)?.workspaceLines,
  ).toBeUndefined();
  const meta = join(
    backups,
    "before-0.2-" + doc.workspaceId,
    ".omniflow",
    "workspace.json",
  );
  expect(readFileSync(meta, "utf8")).toEqual(
    readFileSync(join(fixture, "workspace.json"), "utf8"),
  );
});
test("P10/P17 note override preserves peers, clears and undoes", ({
  onTestFinished,
}) => {
  const { root, store, doc } = setup(onTestFinished);
  const notes = ["one", "two"].map((id) =>
    createInstance(applications[1], id, { x: 1, y: 2 }),
  );
  const added = applyTextCommand(doc.history, { type: "paste", nodes: notes });
  const command = { type: "noteLines", id: "one", value: false } as const;
  const custom = applyTextCommand(added, command);
  expect(custom.current.nodes.at(-2)?.app?.ruled).toBe(false);
  expect(custom.current.nodes.at(-1)).toBe(notes[1]);
  expect(applyTextCommand(custom, command)).toBe(custom);
  expect(applyTextCommand(custom, { ...command, value: null }).current).toEqual(
    added.current,
  );
  expect(applyTextCommand(custom, { type: "undo" }).current).toEqual(
    added.current,
  );
  store.save({ ...doc, history: custom });
  expect(new WorkspaceStore(root).navigate(start)?.document.history).toEqual(
    custom,
  );
});
