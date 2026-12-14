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

async function checkCanvas(page) {
  const note = page.locator(".note");
  const text = note.locator(".note-text");
  const original = await text.innerText();
  const center = async () => {
    const box = await note.boundingBox();
    assert.ok(box);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const at = async (x, y) => {
    const p = await center();
    return Math.abs(p.x - x) < 1 && Math.abs(p.y - y) < 1;
  };
  const drag = async (button, x, y, dx, dy) => {
    await page.mouse.move(x, y);
    await page.mouse.down({ button });
    await page.mouse.move(x + dx, y + dy, { steps: 12 });
    await page.mouse.up({ button });
  };
  const start = await center();
  for (const button of ["right", "middle"]) {
    const before = await center();
    await drag(button, 100, 110, 40, 30);
    await waitForState(
      () => at(before.x + 40, before.y + 30),
      button + " pan failed",
    );
  }
  const before = await center();
  const x = Math.round(start.x - 60),
    y = Math.round(start.y - 40);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 4000);
  const reset = page.getByRole("button", { name: /^(复位视图|Reset view)$/ });
  await waitForState(
    async () => (await reset.innerText()) === "10%",
    "minimum zoom",
  );
  await waitForState(
    () => at(x + (before.x - x) * 0.1, y + (before.y - y) * 0.1),
    "wheel anchor moved",
  );
  await note.dblclick();
  const editor = page.getByRole("textbox");
  await editor.waitFor();
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("中文画布");
  assert.equal(await editor.inputValue(), "中文画布");
  await page.keyboard.press("Control+z");
  assert.equal(await editor.inputValue(), original);
  await page.keyboard.press("Control+a");
  await page.keyboard.insertText("中文画布");
  await page.mouse.click(80, 120);
  assert.equal(await text.innerText(), "中文画布");
  const p = await center();
  await drag("left", p.x, p.y, 90, 50);
  await waitForState(() => at(p.x + 90, p.y + 50), "drag failed");
  await page.keyboard.press("Control+z");
  await waitForState(
    () => at(p.x, p.y),
    "single undo did not restore position",
  );
  assert.equal(await text.innerText(), "中文画布");
  await page.keyboard.press("Control+z");
  await waitForState(
    async () => (await text.innerText()) === original,
    "extra drag history",
  );
  await drag("left", p.x, p.y, 90, 50);
  await waitForState(() => at(p.x + 90, p.y + 50), "move before reset");
  await reset.click();
  await waitForState(
    async () =>
      (await reset.innerText()) === "100%" && (await at(start.x, start.y)),
    "reset view",
  );
  globalThis.console.log(
    "P03/P04 pan, wheel anchor, 10% Chinese editing, drag undo and reset passed",
  );
}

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
    await checkCanvas(page);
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
