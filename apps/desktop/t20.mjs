import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { env } from "node:process";
import executablePath from "electron";
import { _electron } from "playwright";

const cwd = fileURLToPath(new globalThis.URL(".", import.meta.url));
const profile = await mkdtemp(cwd + ".t20-");
try {
  const app = await _electron.launch({
    cwd,
    executablePath,
    args: [
      ".",
      "--user-data-dir=" + profile,
      "--force-device-scale-factor=1",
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
    await key("Control+c");
    await key("Control+v");
    await count(2);
    const source = await ids();
    assert.equal(new Set(source).size, 2);
    const pane = await page.locator(".react-flow__pane").boundingBox();
    await page.mouse.move(60, 70);
    await page.mouse.down();
    await page.mouse.move(pane.width - 60, pane.height - 90, { steps: 12 });
    await page.mouse.up();
    assert.equal(await page.locator(".react-flow__node.selected").count(), 2);
    await key("Control+x");
    await count(0);
    await key("Control+z");
    await count(2);
    assert.deepEqual(await ids(), source);
    const button = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    await button("工作区");
    await button("新建画布");
    await count(1);
    await nodes.first().dblclick();
    const input = page.locator(".note textarea");
    await input.fill("abc");
    await key("Control+a");
    await key("Delete");
    assert.equal(await input.inputValue(), "");
    await key("Escape");
    await nodes.first().click();
    await key("Delete");
    await count(0);
    await key("Control+v");
    await count(2);
    assert.equal(new Set([...source, ...(await ids())]).size, 4);
    await key("Control+z");
    await count(0);
    await key("Control+y");
    await count(2);
    globalThis.console.log("T20 Electron passed");
  } finally {
    await app.close();
  }
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
