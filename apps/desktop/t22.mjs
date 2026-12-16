import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import { fileURLToPath } from "node:url";
import electronPath from "electron";
import { _electron as electron } from "playwright";

for (const lang of ["en-US", "zh-CN"]) {
  const profile = await mkdtemp(join(tmpdir(), "omniflow-t22-"));
  let app;
  try {
    app = await electron.launch({
      executablePath: electronPath,
      cwd: fileURLToPath(new globalThis.URL(".", import.meta.url)),
      args: [
        ".",
        "--force-device-scale-factor=" + (env.DPR ?? "1"),
        "--user-data-dir=" + profile,
        "--lang=" + lang,
      ],
      env: { ...env, ELECTRON_RENDERER_URL: "" },
    });
    const page = await app.firstWindow();
    page.setDefaultTimeout(5000);
    const zh = lang === "zh-CN";
    if (!zh) {
      await page.waitForSelector(".note");
      await page.evaluate(() =>
        globalThis.localStorage.setItem(
          "omniflow.preferences.v1",
          JSON.stringify({ language: "en" }),
        ),
      );
      await page.reload();
    }
    const right = { button: "right" };
    const blank = () => page.mouse.click(160, 140, right);
    const menu = page.locator(".context-menu");
    const notes = page.locator(".react-flow__node");
    const selected = page.locator(".react-flow__node.selected");
    const escape = async () => {
      await page.keyboard.press("Escape");
      await menu.waitFor({ state: "detached" });
    };
    await notes.first().waitFor();
    const resize = zh ? "调整尺寸" : "Resize";
    const handles = page.locator(".note-resize");
    await notes.first().click();
    assert.equal(await page.locator(".note-actions, .note-resize").count(), 0);
    assert.equal(
      await page.evaluate(() => globalThis.devicePixelRatio),
      Number(env.DPR ?? 1),
    );
    await blank();
    await page.locator(".background-menu").waitFor();
    await menu.getByText(zh ? "添加节点" : "Add node").click();
    await page.locator(".app-picker button").first().click();
    const input = page.locator("textarea");
    await input.fill("T22");
    await input.click(right);
    assert.equal(await menu.count(), 0);
    assert.equal(await input.inputValue(), "T22");
    await input.press("Escape");
    const added = notes.filter({ hasText: "T22" });
    const box = await added.boundingBox();
    assert.ok(Math.abs(box.x + box.width / 2 - 160) < 23);
    assert.ok(Math.abs(box.y + box.height / 2 - 140) < 23);
    await notes.first().click(right);
    await page.locator(".node-menu").waitFor();
    assert.equal(await page.locator(".background-menu").count(), 0);
    assert.equal(await selected.count(), 1);
    assert.equal(await selected.filter({ hasText: "T22" }).count(), 0);
    for (const name of zh
      ? ["复制", "剪切", "删除"]
      : ["Copy", "Cut", "Delete"]) {
      assert.equal(
        await menu.getByRole("button", { name, exact: true }).count(),
        1,
      );
    }
    for (const label of [
      resize,
      zh ? "编辑文本" : "Edit text",
      zh ? "恢复默认尺寸" : "Reset size",
    ]) {
      await menu.getByRole("button", { name: label, exact: true }).waitFor();
    }
    const margins = await menu.locator("button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const range = globalThis.document.createRange();
        range.selectNodeContents(button);
        const text = range.getBoundingClientRect(),
          box = button.getBoundingClientRect();
        return Math.min(
          text.left - box.left,
          box.right - text.right,
          text.top - box.top,
          box.bottom - text.bottom,
        );
      }),
    );
    globalThis.console.log(
      lang,
      env.DPR ?? 1,
      "minimum text inset (CSS px)",
      Math.min(...margins),
    );
    assert.ok(Math.min(...margins) >= 0);
    assert.doesNotMatch(await menu.innerText(), /Paste|粘贴/i);
    await escape();
    for (const exit of [
      () => page.keyboard.press("Escape"),
      () => page.mouse.click(44, 320),
      () => added.click(),
      () => notes.first().dblclick(),
    ]) {
      await notes.first().click(right);
      await menu.getByText(resize, { exact: true }).click();
      await handles.waitFor();
      await exit();
      await handles.waitFor({ state: "detached" });
    }
    await input.press("Escape");
    await blankAtEdge();
    async function blankAtEdge() {
      const [width, height] = await page.evaluate(() => [
        globalThis.innerWidth,
        globalThis.innerHeight,
      ]);
      await page.mouse.click(width - 4, height - 4, right);
      const bounds = await menu.boundingBox();
      assert.ok(
        bounds.x >= 0 &&
          bounds.y >= 0 &&
          bounds.x + bounds.width <= width &&
          bounds.y + bounds.height <= height,
      );
    }
    await menu.getByText(zh ? "全选" : "Select all").click();
    await added.click(right);
    await page.locator(".node-menu").waitFor();
    assert.equal(await selected.count(), 2);
    assert.equal(await handles.count(), 0);
    await menu.getByText(resize, { exact: true }).click();
    await added.locator(".note-resize").waitFor();
    assert.equal(await handles.count(), 1);
    await added.click(right);
    await page.mouse.click(44, 320);
    await menu.waitFor({ state: "detached" });
    const before = await added.boundingBox();
    await page.mouse.move(44, 320);
    await page.mouse.down(right);
    await page.mouse.move(144, 320, { steps: 10 });
    await page.mouse.up(right);
    assert.ok((await added.boundingBox()).x - before.x > 70);
    assert.equal(await menu.count(), 0);
    await page.mouse.click(80, 100, right);
    await menu.getByText(zh ? "复位视图" : "Reset view").click();
    await page.mouse.click(80, 100, right);
    await menu.getByText(/Grid|网格/).click();
    await page
      .locator(".react-flow__background pattern path")
      .waitFor({ state: "attached" });
    globalThis.console.log("T22 passed", lang);
  } finally {
    await app?.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 5 });
  }
}
