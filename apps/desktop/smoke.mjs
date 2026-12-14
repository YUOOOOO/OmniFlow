import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import electronPath from "electron";
import { _electron as electron } from "playwright";

const profile = await mkdtemp(join(tmpdir(), "omniflow-smoke-"));
try {
  const app = await electron.launch({
    executablePath: electronPath,
    args: [".", "--user-data-dir=" + profile],
    env: { ...env, ELECTRON_RENDERER_URL: "" },
    timeout: 20000,
  });
  const child = app.process();
  try {
    const page = await app.firstWindow({ timeout: 10000 });
    await page
      .getByRole("heading", { name: "OmniFlow", exact: true })
      .waitFor({ state: "visible", timeout: 10000 });
    assert.equal(await page.title(), "OmniFlow");
    const window = await app.browserWindow(page);
    assert.ok(await window.evaluate((w) => w.isVisible()));
    assert.equal(
      await page.evaluate(() => typeof globalThis.require),
      "undefined",
    );
  } finally {
    await app.close();
  }
  assert.equal(child.exitCode, 0);
  globalThis.console.log("OmniFlow visible, Electron exited with code 0");
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
