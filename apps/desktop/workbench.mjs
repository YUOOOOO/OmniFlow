import { _electron } from "playwright";
import electronPath from "electron";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import assert from "node:assert/strict";
import { createServer } from "node:http";
const server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end("<p>" + req.url + "</p>");
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const profile = mkdtempSync(join(tmpdir(), "omniflow-pty-"));
const app = await _electron.launch({
  executablePath: electronPath,
  cwd: import.meta.dirname,
  args: [".", "--user-data-dir=" + profile],
  env: { ...env, OMNIFLOW_HEADLESS: "1", ELECTRON_RENDERER_URL: "" },
});
try {
  const page = await app.firstWindow({ timeout: 15000 });
  page.setDefaultTimeout(12000);
  await page.locator(".react-flow__pane").waitFor();
  assert.equal(
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isVisible(),
    ),
    false,
  );
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1350, 850),
  );
  const root = join(profile, "default-workspace");
  for (const dir of ["alpha", "beta"]) mkdirSync(join(root, dir));
  writeFileSync(join(root, "alpha", "review.md"), "Preview text");
  const create = async (pattern) => {
    await page.mouse.dblclick(340, 235);
    await page
      .locator(".app-picker button")
      .filter({ hasText: pattern })
      .click();
  };
  await create(/Files|文件管理器/);
  const files = page.locator(".files-view");
  await files.getByText("alpha", { exact: false }).click();
  await files.locator("b").filter({ hasText: "alpha" }).waitFor();
  await files.getByText("review.md").waitFor();
  await files.locator(".tree").press("ArrowDown");
  await files.locator(".tree").press("Enter");
  await files.getByText("Preview text").waitFor();
  await files.getByRole("button", { name: /关闭预览|Close preview/ }).click();
  await files.getByText(/同时创建|Create both/).click();
  await page.locator(".terminal-view").waitFor();
  await page.mouse.click(20, 500);
  await page.keyboard.press("Control+z");
  await page.locator(".terminal-view").waitFor({ state: "detached" });
  assert.equal(await page.locator(".git-view").count(), 0);
  await page.keyboard.press("Control+Shift+z");
  await page.locator(".terminal-view").waitFor();
  await page.keyboard.press("Control+z");
  await page.locator(".git-view").waitFor({ state: "detached" });
  await files.getByText("Git", { exact: true }).click();
  await page.locator(".git-view").waitFor();
  assert.equal(
    await page.locator(".git-view input").first().inputValue(),
    "alpha",
  );
  const beta = files.getByRole("treeitem", { name: "beta" });
  await beta.dragTo(page.locator(".git-view"));
  await page
    .locator(".git-view .transfer-bar")
    .getByText(/取消|Cancel/)
    .click();
  await files.getByText(/Terminal|终端/).click();
  await beta.dragTo(page.locator(".terminal-view"));
  await page
    .locator(".terminal-view .transfer-bar")
    .getByText(/在此启动终端|Start here/)
    .click();
  await page.locator(".xterm-rows").filter({ hasText: "beta>" }).waitFor();
  const url = "http://127.0.0.1:" + server.address().port;
  for (const x of [310, 970]) {
    await page.mouse.dblclick(x, 650);
    await page
      .locator(".app-picker button")
      .filter({ hasText: /浏览器|Browser/ })
      .click();
    const address = page.locator(".browser-view input").last();
    await address.fill(url + "/first");
    await address.press("Enter");
    await page.waitForFunction(
      (count) => {
        const views = Array.from(
          globalThis.document.querySelectorAll("webview"),
        );
        return (
          views.length === count &&
          views.every(
            (v) => v.src.endsWith("/first") && v.getURL().endsWith("/first"),
          )
        );
      },
      x === 310 ? 1 : 2,
    );
  }
  const browser = page.locator(".browser-view").last();
  const input = browser.locator("input");
  await input.fill(url + "/second");
  await input.press("Enter");
  await browser.locator("button").first().click();
  await page.waitForFunction(() =>
    globalThis.document
      .querySelectorAll("webview")[1]
      .getURL()
      .endsWith("/first"),
  );
  await browser.getByRole("button", { name: /浏览历史|History/ }).click();
  await browser
    .locator(".start-page")
    .getByText(url + "/second")
    .click();
  await page.waitForFunction(() =>
    globalThis.document
      .querySelectorAll("webview")[1]
      .getURL()
      .endsWith("/second"),
  );
  assert.deepEqual(
    await app.evaluate(({ webContents }) =>
      Promise.all(
        webContents
          .getAllWebContents()
          .filter((c) => c.getType() === "webview")
          .map((c) =>
            c.executeJavaScript(
              "typeof window.workspace + '/' + typeof require",
            ),
          ),
      ),
    ),
    ["undefined/undefined", "undefined/undefined"],
  );
} finally {
  server.close();
  await app.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
