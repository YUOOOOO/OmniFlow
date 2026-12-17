import { registerUpdates } from "./updates";
import { app, BrowserWindow } from "electron";
import { join } from "node:path";
import { registerWorkspace } from "./workspace-ipc";

async function start() {
  await app.whenReady();
  if (process.platform === "win32")
    app.setAppUserModelId("com.yuooooo.omniflow");
  const window = new BrowserWindow({
    icon: app.isPackaged
      ? join(process.resourcesPath, "icon.ico")
      : join(__dirname, "../../build/icon.ico"),
    title: "OmniFlow",
    show: app.isPackaged || process.env.OMNIFLOW_HEADLESS !== "1",
    frame: false,
    resizable: true,
    minWidth: 320,
    minHeight: 200,
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  const updates = registerUpdates(window);
  registerWorkspace(window, app.getPath("userData"), updates);
  const contents = window.webContents;
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
  contents.on("will-navigate", (event) => event.preventDefault());
  const publishState = () =>
    contents.send("window:maximized", window.isMaximized());
  window.on("maximize", publishState);
  window.on("unmaximize", publishState);
  window.on("restore", publishState);
  contents.ipc.on(
    "window:control",
    (event, action: unknown, ...extra: unknown[]) => {
      if (event.senderFrame !== contents.mainFrame || extra.length) return;
      switch (action) {
        case "sync":
          return publishState();
        case "minimize":
          return window.minimize();
        case "toggle":
          return window.isMaximized() ? window.unmaximize() : window.maximize();
        case "close":
          return window.close();
      }
    },
  );
  const devUrl = process.env.ELECTRON_RENDERER_URL;
  if (!app.isPackaged && devUrl) await window.loadURL(devUrl);
  else await window.loadFile(join(__dirname, "../renderer/index.html"));
}
app.on("window-all-closed", () => app.quit());
start().catch((error: unknown) => {
  console.error(
    "Desktop startup failed",
    error instanceof Error ? error.name : "UnknownError",
  );
  app.exit(1);
});
