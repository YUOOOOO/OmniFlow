import { _electron } from "playwright";
import electronPath from "electron";
import { mkdtempSync, rmSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import assert from "node:assert/strict";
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
  const panels = page.locator(".terminal-view");
  for (const [index, dir] of ["alpha", "beta"].entries()) {
    await page.mouse.dblclick(index ? 1000 : 340, 235);
    await page
      .locator(".app-picker button")
      .filter({ hasText: /终端|Terminal/ })
      .click();
    const panel = panels.nth(index);
    await panel.locator("button").click();
    await panel.locator(".xterm-rows").filter({ hasText: "PS " }).waitFor();
    await panel.locator(".xterm-helper-textarea").focus();
    await page.keyboard.type("cd " + dir);
    await page.keyboard.press("Enter");
    await panel
      .locator(".xterm-rows")
      .filter({ hasText: dir + ">" })
      .waitFor();
  }
  const first = panels.first();
  // Leave less than one full row below the grid, as with a resized canvas node.
  const originalHeight = await first.evaluate((panel) => {
    const node = panel.closest(".app-window");
    const height = node.style.height;
    const screen = panel.querySelector(".xterm-screen");
    const gap =
      panel.querySelector(".xterm").clientHeight - screen.clientHeight;
    node.style.height = node.offsetHeight + 8 - gap + "px";
    return height;
  });
  await page.waitForFunction(() => {
    const root = globalThis.document.querySelector(".terminal-surface .xterm");
    const gap =
      root.clientHeight - root.querySelector(".xterm-screen").clientHeight;
    return gap > 0 && gap < 24;
  });
  const underlay = await first
    .locator(".xterm-viewport")
    .evaluate((element) => {
      const style = globalThis.getComputedStyle(element);
      const screen = element.parentElement.querySelector(".xterm-screen");
      return {
        sameColor:
          style.backgroundColor ===
          globalThis.getComputedStyle(screen.parentElement).backgroundColor,
        overflow: style.overflowY,
      };
    });
  assert.deepEqual(underlay, { sameColor: true, overflow: "hidden" });
  await first.evaluate((panel, height) => {
    panel.closest(".app-window").style.height = height;
  }, originalHeight);
  await first.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("Start-Sleep 60");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  const prompts = first
    .locator(".xterm-rows>div")
    .filter({ hasText: "alpha>" });
  const count = await prompts.count();
  await page.keyboard.press("Control+c");
  await prompts.nth(count).waitFor();
  await page.keyboard.type("echo (20+22)");
  await page.keyboard.press("Enter");
  await first.locator(".xterm-rows").filter({ hasText: "42" }).waitFor();
  const prior = await page.evaluate(async () => {
    const session = await globalThis.workspace.navigate({
      type: "start",
      zh: true,
      background: "dots",
    });
    const doc = session.value.document;
    const other = await globalThis.workspace.navigate({
      type: "newCanvas",
      zh: true,
      background: "dots",
    });
    const terminal = doc.history.current.nodes.find(
      (n) => n.app?.type === "terminal",
    );
    const request = {
      action: "attach",
      id: terminal.id,
      canvasId: doc.canvasId,
      workspaceId: doc.workspaceId,
    };
    const mismatch = await globalThis.workspace.terminal(request);
    const back = await globalThis.workspace.navigate({
      type: "canvas",
      id: doc.canvasId,
    });
    return [other.ok, mismatch.ok, back.ok];
  });
  assert.deepEqual(prior, [true, false, true]);
  await page.reload();
  for (const [index, dir] of ["alpha", "beta"].entries()) {
    const panel = panels.nth(index);
    await panel
      .locator(".xterm-rows")
      .filter({ hasText: dir + ">" })
      .waitFor();
    await panel.locator(".xterm-helper-textarea").focus();
    await page.keyboard.type("echo (44+55)");
    await page.keyboard.press("Enter");
    await panel.locator(".xterm-rows").filter({ hasText: "99" }).waitFor();
    if (index === 1) {
      await page.locator(".app-titlebar").nth(index).dblclick();
      const focused = page.locator("dialog:modal .terminal-surface");
      await focused.locator("textarea").focus();
      await page.keyboard.type(
        "Write-Host ('READ'+'ABLE') -ForegroundColor Yellow",
      );
      await page.keyboard.press("Enter");
      const sample = focused.getByText("READABLE", { exact: true });
      await sample.waitFor();
      for (const theme of ["light", "dark"]) {
        await page.evaluate((mode) => {
          globalThis.document.documentElement.dataset.theme = mode;
        }, theme);
        await page.waitForFunction((mode) => {
          const surface = globalThis.document.querySelector(
            "dialog:modal .xterm-screen",
          );
          const background = globalThis.getComputedStyle(
            surface.parentElement,
          ).backgroundColor;
          return mode === "light"
            ? background === "rgb(255, 255, 255)"
            : background === "rgb(33, 37, 46)";
        }, theme);
        const ratio = await sample.evaluate((span) => {
          function luminance(element) {
            const style = globalThis.getComputedStyle(element);
            const rgb = element === span ? style.color : style.backgroundColor;
            const [red, green, blue] = rgb.match(/[0-9]+/g).map((value) => {
              const n = Number(value) / 255;
              return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
          }
          const fg = luminance(span);
          const bg = luminance(span.closest(".xterm-screen").parentElement);
          return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
        });
        assert.ok(ratio >= 4.5, theme + " contrast " + ratio);
      }
      await page.keyboard.press("Escape");
      break;
    }
    await panel.locator("button").click();
    await panel
      .locator(".terminal-actions span")
      .filter({ hasText: /Stopped|已停止/ })
      .waitFor();
  }
  const stopped = await page.evaluate(async () => {
    const api = globalThis.workspace;
    const start = await api.navigate({
      type: "start",
      zh: true,
      background: "dots",
    });
    const doc = start.value.document;
    const id = doc.history.current.nodes
      .filter((n) => n.app?.type === "terminal")
      .at(-1).id;
    const target = { workspaceId: doc.workspaceId, canvasId: doc.canvasId, id };
    const first = await api.terminal({ ...target, action: "attach" });
    await api.terminalEnabled(false);
    const blocked = await api.terminal({ ...target, action: "start" });
    await api.terminalEnabled(true);
    const last = await api.terminal({ ...target, action: "attach" });
    return [first.value.running, blocked.ok, last.value.running];
  });
  assert.deepEqual(stopped, [true, false, false]);
} finally {
  await app.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 4 });
}
