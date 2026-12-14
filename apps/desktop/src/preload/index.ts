import { contextBridge, ipcRenderer } from "electron";
import type { WindowControls } from "../window-controls";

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
