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
    await page.locator(".app-picker button").last().click();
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
    if (index === 1) break;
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
