import { expect, test, vi } from "vitest";
import type { BrowserWindow } from "electron";
import { EventEmitter } from "node:events";
import { registerUpdates } from "../src/main/updates";
import { autoUpdater } from "electron-updater";
vi.mock("electron", () => ({ app: { isPackaged: true } }));
vi.mock("electron-updater", async () => ({
  autoUpdater: Object.assign(new (await import("node:events")).EventEmitter(), {
    checkForUpdates: vi.fn(),
    downloadUpdate: vi.fn(async () => []),
    quitAndInstall: vi.fn(),
  }),
}));
test.runIf(process.platform === "win32")(
  "0.1 update flow requires successful save before installation",
  async () => {
    const handle = vi.fn();
    const mainFrame = {};
    const close = vi.fn();
    const webContents = Object.assign(new EventEmitter(), {
      ipc: { handle },
      mainFrame,
      isDestroyed: () => false,
      send: vi.fn(),
    });
    const updates = registerUpdates({
      webContents,
      close,
    } as unknown as BrowserWindow);
    webContents.emit("did-finish-load");
    expect(autoUpdater.checkForUpdates).toHaveBeenCalledOnce();
    expect(autoUpdater.allowPrerelease).toBe(false);
    const action = (name: string) =>
      handle.mock.calls[0][1]({ senderFrame: mainFrame }, name);
    const info = {
      version: "0.2.0",
      files: [],
      path: "setup.exe",
      sha512: "test",
      releaseDate: new Date().toISOString(),
    };
    autoUpdater.emit("update-available", info);
    await action("download");
    expect(autoUpdater.downloadUpdate).toHaveBeenCalledOnce();
    autoUpdater.emit("update-downloaded", {
      ...info,
      downloadedFile: "setup.exe",
    });
    await action("install");
    expect(close).toHaveBeenCalledOnce();
    expect(updates.finish(false)).toBe(false);
    expect(autoUpdater.quitAndInstall).not.toHaveBeenCalled();
    expect((await action("status")).phase).toBe("ready");
    await action("install");
    expect(updates.finish(true)).toBe(true);
    expect(autoUpdater.quitAndInstall).toHaveBeenCalledWith(false, true);
  },
);
