import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { env } from "node:process";

async function waitForState(check, description) {
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (await check()) return;
    await delay(50);
  }
  assert.fail(description);
}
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
    page.setDefaultTimeout(5000);
    assert.ok(await window.evaluate((w) => w.isResizable()));
    const button = (name) => page.getByRole("button", { name });
    const maximize = button(/^(最大化|Maximize)$/);
    const restore = button(/^(还原|Restore)$/);
    const checkMaximized = async (expected) => {
      await waitForState(
        async () =>
          (await window.evaluate((w) => w.isMaximized())) === expected,
        `Expected maximized=${expected}`,
      );
      await (expected ? restore : maximize).waitFor({ state: "visible" });
    };
    await page.keyboard.press("Tab");
    const minimize = button(/^(最小化|Minimize)$/);
    assert.ok(await minimize.evaluate((el) => el.matches(":focus-visible")));
    await minimize.click();
    await waitForState(
      () => window.evaluate((w) => w.isMinimized()),
      "Expected minimized",
    );
    await window.evaluate((w) => w.restore());
    await waitForState(
      () => window.evaluate((w) => !w.isMinimized()),
      "Expected visible after restore",
    );
    await maximize.click();
    await checkMaximized(true);
    await restore.click();
    await checkMaximized(false);
    await window.evaluate((w) => w.maximize());
    await checkMaximized(true);
    await window.evaluate((w) => w.unmaximize());
    await checkMaximized(false);
    await button(/^(关闭|Close)$/).click();
    await waitForState(
      () => child.exitCode !== null,
      "Close did not exit Electron",
    );
  } finally {
    if (child.exitCode === null) await app.close();
  }
  assert.equal(child.exitCode, 0);
  globalThis.console.log("OmniFlow visible, Electron exited with code 0");
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
