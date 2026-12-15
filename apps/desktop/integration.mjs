import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { env } from "node:process";
import executablePath from "electron";
import { _electron } from "playwright";

const cwd = fileURLToPath(new globalThis.URL(".", import.meta.url));
const profile = await mkdtemp(cwd + ".integration-");
try {
  const app = await _electron.launch({
    cwd,
    executablePath,
    args: [
      ".",
      "--user-data-dir=" + profile,
      "--force-device-scale-factor=" + (env.DPR ?? "1"),
      "--lang=zh-CN",
    ],
    env: { ...env, ELECTRON_RENDERER_URL: "" },
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(6000);
    const key = (k) => page.keyboard.press(k);
    const nodes = page.locator(".react-flow__node");
    const count = async (n) =>
      page.waitForFunction(
        (n) =>
          globalThis.document.querySelectorAll(".react-flow__node").length ===
          n,
        n,
      );
    const ids = () =>
      nodes.evaluateAll((items) => items.map((el) => el.dataset.id));
    await nodes.first().waitFor();
    await nodes.first().click();
    const note = nodes.locator(".note");
    assert.equal(await page.locator(".note-resize").count(), 0);
    await note.click({ button: "right" });
    await page.getByText("调整尺寸").click();
    const before = await note.boundingBox();
    const handle = await note.locator(".note-resize").boundingBox();
    const x = handle.x + handle.width / 2;
    const y = handle.y + handle.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 60, y + 40, { steps: 10 });
    await page.waitForFunction(({ width, height }) => {
      const box = globalThis.document
        .querySelector(".note")
        .getBoundingClientRect();
      return box.width > width && box.height > height;
    }, before);
    await page.mouse.up();
    const resized = await note.boundingBox();
    assert.ok(resized.width > before.width && resized.height > before.height);
    const source = await note.elementHandle();
    const right = { button: "right" };
    const click = (scope, name) =>
      scope.getByRole("button", { name, exact: true }).click();
    await note.click(right);
    await click(page.locator(".node-menu"), "复制");
    await click(page, "工作区");
    await click(page, "新建画布");
    // Each canvas starts with the same sample node ID.
    await page.waitForFunction((element) => !element.isConnected, source);
    await note.waitFor();
    await note.click();
    assert.equal(await page.locator(".note-resize").count(), 0);
    const target = await ids();
    assert.equal(target.length, 1);
    await page.mouse.click(140, 150, right);
    await click(page.locator(".background-menu"), "粘贴");
    await count(2);
    const pasted = page.locator(".react-flow__node.selected .note");
    await pasted.waitFor();
    const box = await pasted.boundingBox();
    assert.equal(box.width, resized.width);
    assert.equal(box.height, resized.height);
    assert.ok(Math.abs(box.x + box.width / 2 - 140) < 1);
    assert.ok(Math.abs(box.y + box.height / 2 - 150) < 1);
    await key("Control+z");
    await count(1);
    assert.deepEqual(await ids(), target);
    globalThis.console.log(
      "T20/T21/T22 resize, menu copy, cross-canvas paste and undo passed",
    );
  } finally {
    await app.close();
  }
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
