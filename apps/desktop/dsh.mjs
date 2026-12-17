import { _electron } from "playwright";
import electronPath from "electron";
import { mkdtempSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import assert from "node:assert/strict";
import { createServer } from "node:http";
const requests = [];
const server = createServer(async (req, res) => {
  let body = "";
  req.setEncoding("utf8");
  for await (const chunk of req) body += chunk;
  requests.push(body);
  res.writeHead(200, { "content-type": "text/event-stream" });
  const events = [
    {
      type: "message_start",
      message: {
        id: "msg_test",
        type: "message",
        role: "assistant",
        model: "deepseek-v4-flash",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 10, output_tokens: 0 },
      },
    },
    {
      type: "content_block_start",
      index: 0,
      content_block: { type: "text", text: "" },
    },
    {
      type: "content_block_delta",
      index: 0,
      delta: { type: "text_delta", text: "OmniFlowLocalResult" },
    },
    { type: "content_block_stop", index: 0 },
    {
      type: "message_delta",
      delta: { stop_reason: "end_turn", stop_sequence: null },
      usage: { output_tokens: 1 },
    },
    { type: "message_stop" },
  ];
  for (const event of events)
    res.write(
      "event: " + event.type + "\ndata: " + JSON.stringify(event) + "\n\n",
    );
  res.end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const profile = mkdtempSync(join(tmpdir(), "omniflow-dsh-"));
assert.ok(
  env.OMNIFLOW_DSH_NODE && env.OMNIFLOW_DSH_CLI,
  "Set DSH runtime paths",
);
const launch = () =>
  _electron.launch({
    executablePath: electronPath,
    cwd: import.meta.dirname,
    args: [".", "--user-data-dir=" + profile],
    env: {
      ...env,
      OMNIFLOW_HEADLESS: "1",
      ELECTRON_RENDERER_URL: "",
      DSH_HOME: join(profile, "harness"),
      DEEPSEEK_BASE_URL: "http://127.0.0.1:" + server.address().port,
      DEEPSEEK_API_KEY: "local-fixture",
    },
  });
let app = await launch();
try {
  const page = await app.firstWindow();
  page.setDefaultTimeout(20000);
  await page.locator(".react-flow__pane").waitFor();
  await app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()[0].setSize(1560, 1000),
  );
  const root = join(profile, "default-workspace");
  await page.evaluate(() => {
    globalThis.confirm = () => {
      throw new Error("Unexpected native confirmation");
    };
  });
  const dialogs = [];
  page.on("dialog", (dialog) => {
    dialogs.push(dialog.type());
    void dialog.dismiss();
  });
  for (const [index, dir] of ["alpha", "beta"].entries()) {
    mkdirSync(join(root, dir));
    await page.mouse.dblclick(index ? 1020 : 340, index ? 690 : 250);
    await page
      .locator(".app-picker button")
      .filter({ hasText: /DeepSeek/ })
      .click();
    const panel = page.locator(".dsh-view").nth(index);
    await panel
      .getByRole("button", { name: /目录与角色|Folder and role/ })
      .click();
    await panel.locator("input").first().fill(dir);
    await panel.locator("input").last().fill("ReviewRole");
    await panel.locator("textarea").fill("OnlyLocal" + dir);
    await panel.getByRole("button", { name: /发送|Send/ }).click();
    await panel
      .getByRole("button", { name: /允许并发送|Allow and send/ })
      .click();
    if (index) {
      await panel.getByRole("button", { name: /停止|Stop/ }).click();
      await panel.getByText(/已停止|Stopped/).waitFor();
      assert.deepEqual(dialogs, []);
      await app.close();
      app = await launch();
      const reopened = await app.firstWindow();
      await reopened
        .locator(".dsh-view")
        .filter({ hasText: /已完成|Completed/ })
        .locator(".md-preview")
        .last()
        .filter({ hasText: "OmniFlowLocalResult" })
        .waitFor();
      await reopened.getByText("OnlyLocalalpha", { exact: true }).waitFor();
      await reopened.getByText("ResumeAlpha", { exact: true }).waitFor();
      continue;
    }
    await panel
      .locator("[role=status]")
      .filter({ hasText: /已完成|Completed|失败|failed|missing/ })
      .waitFor({ timeout: 90000 });
    assert.match(
      await panel.locator("[role=status]").innerText(),
      /已完成|Completed/,
    );
    assert.ok(
      requests.some(
        (body) =>
          body.includes("ReviewRole") && body.includes("OnlyLocalalpha"),
      ),
    );
    await panel
      .getByRole("button", { name: /写入新笔记|Create note from result/ })
      .click();
    await page.locator(".md-note").waitFor();
    await page.mouse.click(680, 600);
    await page.keyboard.press("Control+z");
    await page.locator(".md-note").waitFor({ state: "detached" });
    await page.keyboard.press("Control+Shift+z");
    await page.locator(".md-note").waitFor();
    await panel.locator("textarea").fill("Follow up");
    await panel.getByRole("button", { name: /发送|Send/ }).click();
    await panel.getByText(/执行中|Running/).waitFor();
    await panel.getByText(/已完成|Completed/).waitFor({ timeout: 90000 });
    const note = page.locator(".md-note textarea");
    await note.fill("NotAttachedBefore SelectedOnly NotAttachedAfter");
    await note.evaluate((el) => {
      el.focus();
      el.setSelectionRange(18, 30);
      el.dispatchEvent(new globalThis.MouseEvent("mouseup", { bubbles: true }));
    });
    assert.equal(
      await note.evaluate((el) =>
        el.value.slice(el.selectionStart, el.selectionEnd),
      ),
      "SelectedOnly",
    );
    await page.locator(".md-note .send-to").selectOption({ index: 1 });
    await panel
      .locator(".transfer-bar")
      .filter({ hasText: "SelectedOnly" })
      .waitFor();
    await panel.locator("textarea").fill("ResumeAlpha");
    await panel.getByRole("button", { name: /发送|Send/ }).click();
    await panel
      .getByRole("button", { name: /允许并发送|Allow and send/ })
      .click();
    await panel.getByText(/执行中|Running/).waitFor();
    await panel.getByText(/已完成|Completed/).waitFor({ timeout: 90000 });
    await panel.locator("article .send-to").last().selectOption({ index: 1 });
    await page
      .locator(".md-note .transfer-bar")
      .getByText(/追加到笔记|Append to note/)
      .click();
    assert.ok((await note.inputValue()).endsWith("OmniFlowLocalResult"));
    assert.ok(
      requests.some(
        (body) =>
          body.includes("ResumeAlpha") &&
          body.includes("OnlyLocalalpha") &&
          body.includes("Selected passage:") &&
          body.includes("SelectedOnly") &&
          !body.includes("NotAttachedBefore") &&
          !body.includes("NotAttachedAfter"),
      ),
    );
    const fixture = join(root, "review.txt");
    writeFileSync(fixture, "Approved file");
    await page.mouse.dblclick(340, 690);
    await page
      .locator(".app-picker button")
      .filter({ hasText: /文件管理器|Files/ })
      .click();
    const files = page.locator(".files-view");
    await files.getByText("review.txt").click();
    await files.locator(".transfer-bar span").dragTo(panel);
    await panel
      .locator(".transfer-bar")
      .filter({ hasText: "Approved file" })
      .waitFor();
    await panel.locator("textarea").fill("Check file");
    const count = requests.length;
    await panel.getByRole("button", { name: /发送|Send/ }).click();
    await panel.getByRole("button", { name: /取消|Cancel/ }).click();
    assert.equal(requests.length, count);
    writeFileSync(fixture, "Changed file");
    await panel.getByRole("button", { name: /发送|Send/ }).click();
    await panel
      .getByRole("button", { name: /允许并发送|Allow and send/ })
      .click();
    await panel.getByRole("alert").waitFor();
    assert.equal(requests.length, count);
    writeFileSync(fixture, "Approved file");
    await panel.getByRole("button", { name: /发送|Send/ }).click();
    await panel
      .getByRole("button", { name: /允许并发送|Allow and send/ })
      .click();
    await panel.getByText(/执行中|Running/).waitFor();
    await panel.getByText(/已完成|Completed/).waitFor({ timeout: 90000 });
    assert.ok(
      requests.some(
        (body) =>
          body.includes("Approved file") && !body.includes("Changed file"),
      ),
    );
  }
} finally {
  server.close();
  await app.close();
  rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
