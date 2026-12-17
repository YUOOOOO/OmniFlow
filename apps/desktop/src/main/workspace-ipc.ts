import { layerState } from "@omniflow/core";
import { open, readdir } from "node:fs/promises";
import { appRequest, localPath } from "./paths";
import {
  shell,
  dialog,
  type BrowserWindow,
  type IpcMainInvokeEvent,
} from "electron";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { Harness } from "./harness";
import { repository } from "./repository";

import { Terminals } from "./terminals";
import { WorkspaceStore } from "./workspace-store";
import {
  validateDocument,
  check,
  navigation,
  WorkspaceError,
} from "./validation";
import type { Result } from "../workspace";

export function registerWorkspace(
  window: BrowserWindow,
  userData: string,
  updates: { finish: (saved: boolean) => boolean },
) {
  const store = new WorkspaceStore(userData);
  const harness = new Harness(store, join(userData, "dsh"));
  window.once("closed", () => harness.dispose());
  const contents = window.webContents;
  const terminals = new Terminals(
    (event) => {
      if (!contents.isDestroyed()) contents.send("terminal:output", event);
    },
    (target, directory) => {
      const { root, node } = store.appContext(target, "terminal");
      return localPath(root, directory ?? node.app?.payload ?? "");
    },
  );
  window.once("closed", () => terminals.dispose());
  let navigating = false;
  function handle<T>(action: string, run: (value: unknown) => T | Promise<T>) {
    contents.ipc.handle(
      "workspace:" + action,
      async (
        event: IpcMainInvokeEvent,
        ...args: unknown[]
      ): Promise<Result<T>> => {
        try {
          check(
            event.senderFrame === contents.mainFrame &&
              args.length === 1 &&
              !navigating,
          );
          return { ok: true, value: await run(args[0]) };
        } catch (error) {
          const code = error instanceof WorkspaceError ? error.code : "storage";
          console.error("workspace:" + action, code);
          return { ok: false, error: code };
        }
      },
    );
  }
  handle("snapshots", (id) => store.snapshots(id));
  handle("search", (value) => store.search(value));
  handle("dshEnabled", (value) => harness.setEnabled(value));
  handle("dsh", (input) => harness.request(input));
  handle("preview", async (input) => {
    const { root } = store.appContext(appRequest(input), "files");
    check(input && typeof input === "object" && "path" in input);
    const file = await open(localPath(root, input.path, false), "r");
    try {
      const { size } = await file.stat();
      if (size > 512 * 1024) return { size, text: null };
      const bytes = Buffer.alloc(size);
      const { bytesRead } = await file.read(bytes);
      const content = bytes.subarray(0, bytesRead);
      return {
        size,
        text: content.includes(0) ? null : content.toString("utf8"),
      };
    } finally {
      await file.close();
    }
  });
  handle("files", async (input) => {
    const { root, node, nodes } = store.appContext(appRequest(input), "files");
    check(
      input &&
        typeof input === "object" &&
        "path" in input &&
        "open" in input &&
        typeof input.open === "boolean",
    );
    const path = localPath(root, input.path, !input.open);
    if (input.open) {
      check(!layerState(nodes).locked.has(node.id));
      check(!(await shell.openPath(path)), "storage");
      return [];
    }
    return (await readdir(path, { withFileTypes: true }))
      .filter(
        (entry) =>
          (entry.isFile() || entry.isDirectory()) &&
          ![".git", ".omniflow"].includes(entry.name.toLowerCase()),
      )
      .map((entry) => ({ name: entry.name, folder: entry.isDirectory() }))
      .sort(
        (a, b) =>
          Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name),
      );
  });
  handle("git", (input) => {
    const { root, node, nodes } = store.appContext(appRequest(input), "git");
    check(!layerState(nodes).locked.has(node.id));
    return repository(root, input);
  });
  handle("terminalEnabled", (value) => terminals.setEnabled(value));
  handle("terminal", (value) => terminals.request(value));
  handle("save", (value) => {
    validateDocument(value);
    const revision = store.save(value);
    terminals.sync({ ...value, revision });
    harness.sync({ ...value, revision });
    return revision;
  });
  function navigate(request: import("../workspace").Navigation, path?: string) {
    const session = store.navigate(request, path);
    if (session) {
      terminals.sync(session.document);
      harness.sync(session.document);
    }
    return session;
  }
  handle("navigate", async (value) => {
    navigation(value);
    navigating = true;
    try {
      if (value.type !== "create" && value.type !== "open")
        return navigate(value);
      const selection = await dialog.showOpenDialog(window, {
        properties:
          value.type === "create"
            ? ["openDirectory", "createDirectory"]
            : ["openDirectory"],
      });
      if (selection.canceled) return null;
      check(selection.filePaths.length === 1);
      return navigate(value, selection.filePaths[0]);
    } finally {
      navigating = false;
    }
  });
  let token: string | undefined;
  let confirmed = false;
  let ready = false;
  contents.on("did-start-loading", () => {
    ready = false;
    token = undefined;
  });
  contents.ipc.on("workspace:ready", (event) => {
    if (event.senderFrame === contents.mainFrame) ready = true;
  });
  window.on("close", (event) => {
    if (confirmed || !ready || contents.isCrashed()) return;
    event.preventDefault();
    if (token) return;
    token = randomUUID();
    contents.send("workspace:close", token);
  });
  contents.ipc.on(
    "workspace:finish",
    (event, id: unknown, saved: unknown, ...extra: unknown[]) => {
      if (
        event.senderFrame !== contents.mainFrame ||
        !token ||
        id !== token ||
        typeof saved !== "boolean" ||
        extra.length
      )
        return;
      token = undefined;
      confirmed = saved;
      if (!updates.finish(saved) && saved) window.close();
    },
  );
}
