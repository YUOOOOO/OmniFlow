import { contextBridge, ipcRenderer } from "electron";
import type { WindowControls } from "../window-controls";
import type { WorkspaceBridge } from "../workspace";

const workspace: WorkspaceBridge = {
  navigate: (request) => ipcRenderer.invoke("workspace:navigate", request),
  snapshots: (id) => ipcRenderer.invoke("workspace:snapshots", id),
  search: (id) => ipcRenderer.invoke("workspace:search", id),
  save: (document) => ipcRenderer.invoke("workspace:save", document),
  onClose(callback) {
    const listener = (_event: unknown, token: unknown) => {
      if (typeof token === "string") callback(token);
    };
    ipcRenderer.on("workspace:close", listener);
    ipcRenderer.send("workspace:ready");
    return () => {
      ipcRenderer.removeListener("workspace:close", listener);
    };
  },
  finishClose: (token, saved) =>
    ipcRenderer.send("workspace:finish", token, saved),
};
contextBridge.exposeInMainWorld("workspace", workspace);

const controls: WindowControls = {
  minimize: () => ipcRenderer.send("window:control", "minimize"),
  toggleMaximize: () => ipcRenderer.send("window:control", "toggle"),
  close: () => ipcRenderer.send("window:control", "close"),
  onMaximized(callback) {
    const listener = (_event: unknown, value: unknown) => {
      if (typeof value === "boolean") callback(value);
    };
    ipcRenderer.on("window:maximized", listener);
    ipcRenderer.send("window:control", "sync");
    return () => {
      ipcRenderer.removeListener("window:maximized", listener);
    };
  },
};
contextBridge.exposeInMainWorld("windowControls", controls);
