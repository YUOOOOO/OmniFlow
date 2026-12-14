import { app, BrowserWindow } from "electron";
import { join } from "node:path";

async function start() {
  await app.whenReady();
  const window = new BrowserWindow({
    title: "OmniFlow",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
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
