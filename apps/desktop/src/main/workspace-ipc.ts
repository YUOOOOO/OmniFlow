import { dialog, type BrowserWindow, type IpcMainInvokeEvent } from "electron";
import { randomUUID } from "node:crypto";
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
  const contents = window.webContents;
  const terminals = new Terminals(
    (event) => {
      if (!contents.isDestroyed()) contents.send("terminal:output", event);
    },
    (target) => store.terminalRoot(target),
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
  handle("terminalEnabled", (value) => terminals.setEnabled(value));
  handle("terminal", (value) => terminals.request(value));
  handle("save", (value) => {
    validateDocument(value);
    const revision = store.save(value);
    terminals.sync({ ...value, revision });
    return revision;
  });
  function navigate(request: import("../workspace").Navigation, path?: string) {
    const session = store.navigate(request, path);
    if (session) terminals.sync(session.document);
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
