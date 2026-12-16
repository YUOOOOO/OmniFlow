import { app, type BrowserWindow } from "electron";
import { autoUpdater } from "electron-updater";
import type { UpdateState } from "../updates";
export function registerUpdates(window: BrowserWindow) {
  const enabled =
    app.isPackaged &&
    process.platform === "win32" &&
    !process.env.PORTABLE_EXECUTABLE_FILE;
  let state: UpdateState = { phase: enabled ? "idle" : "unsupported" };
  const contents = window.webContents;
  function publish(next: UpdateState) {
    state = next;
    if (!contents.isDestroyed()) contents.send("update:state", state);
  }
  async function check() {
    if (!enabled || !["idle", "latest", "error"].includes(state.phase)) return;
    publish({ phase: "checking" });
    try {
      await autoUpdater.checkForUpdates();
    } catch {
      publish({ phase: "error" });
    }
  }
  if (enabled) {
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    autoUpdater.allowPrerelease = false;
    autoUpdater.logger = null;
    autoUpdater.on("error", () => publish({ phase: "error" }));
    autoUpdater.on("update-available", (info) =>
      publish({ phase: "available", version: info.version }),
    );
    autoUpdater.on("update-not-available", () => publish({ phase: "latest" }));
    autoUpdater.on("download-progress", (info) =>
      publish({
        ...state,
        phase: "downloading",
        percent: Math.round(info.percent),
      }),
    );
    autoUpdater.on("update-downloaded", (info) =>
      publish({ phase: "ready", version: info.version }),
    );
    contents.once("did-finish-load", () => void check());
  }
  contents.ipc.handle(
    "update:action",
    async (event, action: unknown, ...extra: unknown[]) => {
      if (event.senderFrame !== contents.mainFrame || extra.length)
        throw Error("Invalid request");
      if (enabled) {
        if (action === "check") void check();
        if (action === "download" && state.phase === "available") {
          publish({ ...state, phase: "downloading", percent: 0 });
          void autoUpdater
            .downloadUpdate()
            .catch(() => publish({ phase: "error" }));
        }
        if (action === "install" && state.phase === "ready") {
          publish({ ...state, phase: "saving" });
          window.close();
        }
      }
      return state;
    },
  );
  return {
    finish(saved: boolean) {
      if (state.phase !== "saving") return false;
      if (!saved) {
        publish({ ...state, phase: "ready" });
        return false;
      }
      autoUpdater.quitAndInstall(false, true);
      return true;
    },
  };
}
