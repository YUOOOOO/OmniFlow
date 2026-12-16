import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { env } from "node:process";
import electronPath from "electron";
import { _electron as electron } from "playwright";
const cwd = fileURLToPath(new globalThis.URL(".", import.meta.url));
const profile = await mkdtemp(cwd + "t21-profile-");
async function run(check) {
  const app = await electron.launch({
    cwd,
    executablePath: electronPath,
    args: [
      ".",
      "--lang=zh-CN",
      "--force-device-scale-factor=" + (env.DPR ?? "1"),
      "--user-data-dir=" + profile,
    ],
    env: { ...env, ELECTRON_RENDERER_URL: "" },
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(6000);
    const note = page.locator(".note").first();
    await note.waitFor();
    await check(page, note);
  } finally {
    await app.close();
  }
}
async function size(page, width, height) {
  await page.waitForFunction(
    ([w, h]) => {
      const rect = globalThis.document
        .querySelector(".note")
        .getBoundingClientRect();
      return Math.abs(rect.width - w) < 1 && Math.abs(rect.height - h) < 1;
    },
    [width, height],
  );
}
try {
  let w, h;
  await run(async (page, note) => {
    const original = await note.boundingBox();
    w = original.width / 2;
    h = original.height / 2;
    await page.locator(".zoom-value").click();
    const input = page.locator(".zoom-panel input");
    await input.fill("50");
    await input.press("Enter");
    await size(page, w, h);
    const handle = page.locator(".note-resize");
    assert.equal(await handle.count(), 0);
    await note.click();
    assert.deepEqual(
      [await page.locator(".note-actions").count(), await handle.count()],
      [0, 0],
    );
    await note.click({ button: "right" });
    await page.getByText("恢复默认尺寸").waitFor();
    assert.ok(await page.getByText("恢复默认尺寸").isDisabled());
    await page.getByText("调整尺寸").click();
    await handle.waitFor();
    const box = await handle.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y + 30, { steps: 10 });
    await size(page, w + 50, h + 30);
    await page.mouse.up();
    await page.keyboard.press("Control+z");
    await size(page, w, h);
    await page.keyboard.press("Control+y");
    await size(page, w + 50, h + 30);
  });
  await run(async (page, note) => {
    await size(page, w + 50, h + 30);
    await note.click();
    assert.equal(await page.locator(".note-resize").count(), 0);
    await note.click({ button: "right" });
    await page.getByRole("button", { name: /恢复默认尺寸|Reset size/ }).click();
    await size(page, w, h);
    await note.click({ button: "right" });
    await page.getByText("编辑文本").click();
    await note.locator("textarea").waitFor();
  });
  globalThis.console.log("T21 Electron passed");
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
