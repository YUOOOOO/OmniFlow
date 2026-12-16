import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, rename } from "node:fs/promises";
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

const percentage = (page) => buttonFor(page, /缩放比例|Zoom percentage/);
const zoomInput = (page) =>
  page.getByRole("textbox", { name: /缩放比例|Zoom percentage/ });

async function checkZoom(page, note, start, before, at) {
  const display = percentage(page);
  const input = zoomInput(page);
  const original = await note.boundingBox();
  const check = async (percent) => {
    const factor = percent / 100;
    await waitForState(
      async () =>
        (await display.innerText()) === percent + "%" &&
        Math.abs((await note.boundingBox()).width - original.width * factor) <
          0.1 &&
        (await at(
          start.x + (before.x - start.x) * factor,
          start.y + (before.y - start.y) * factor,
        )),
      "incorrect scale or center: " + percent,
    );
  };
  assert.equal(await display.count(), 1);
  await display.click();
  assert.ok(await focused(input));
  assert.deepEqual(
    await input.evaluate((el) => [
      el.value,
      el.selectionStart,
      el.selectionEnd,
    ]),
    ["100", 0, 3],
  );
  await page.keyboard.type("137");
  await page.keyboard.press("Control+0");
  for (const extra of [{ isComposing: true }, { keyCode: 229 }]) {
    await input.dispatchEvent("keydown", { key: "Enter", ...extra });
    assert.ok(await focused(input));
  }
  assert.equal(await input.inputValue(), "137");
  await input.press("Enter");
  await check(137);
  for (const action of ["Escape", "blur", "invalid"]) {
    await display.click();
    await input.fill(action === "invalid" ? "80x" : "80");
    if (action === "blur") await page.mouse.click(90, 100);
    else await input.press(action === "Escape" ? "Escape" : "Enter");
    await check(137);
  }
  for (const [value, expected] of [
    ["300", 200],
    ["5", 10],
    ["100", 100],
  ]) {
    await display.click();
    await input.fill(value);
    await input.press("Enter");
    await check(expected);
  }
  await page.locator(".zoom-panel button:has(+ button svg)").waitFor();
}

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
  const corner = await note.boundingBox();
  const selected = page.locator(".react-flow__node.selected");
  await drag("left", corner.x - 30, corner.y - 30, 36, 36);
  await waitForState(() => selected.isVisible(), "partial selection failed");
  await drag("left", corner.x - 30, corner.y - 30, 24, 24);
  await waitForState(() => selected.count().then((n) => n === 0), "near miss");
  const start = await center();
  for (const button of ["right", "middle"]) {
    const before = await center();
    await drag(button, 100, 110, 40, 30);
    assert.equal(await page.getByText(/画布背景|Canvas background/).count(), 0);
    await waitForState(
      () => at(before.x + 40, before.y + 30),
      button + " pan failed",
    );
  }
  const before = await center();
  await checkZoom(page, note, start, before, at);
  const x = Math.round(start.x - 60),
    y = Math.round(start.y - 40);
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, 4000);
  const reset = page.getByRole("button", { name: /^(复位视图|Reset view)$/ });
  await waitForState(
    async () => (await percentage(page).innerText()) === "10%",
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
      (await percentage(page).innerText()) === "100%" &&
      (await at(start.x, start.y)),
    "reset view",
  );
  globalThis.console.log(
    "P03/P04 pan, wheel anchor, 10% Chinese editing, drag undo and reset passed",
  );
}

const focused = (locator) => locator.evaluate((el) => el.matches(":focus"));
const buttonFor = (page, name) => page.getByRole("button", { name });

async function checkWorkspace(page) {
  const trigger = buttonFor(page, /^(工作区|Workspace)$/);
  const menu = page.locator(".workspace-popup");
  const title = page.locator("button.canvas-name");
  const original = await title.innerText();
  const started = Date.now();
  await trigger.hover();
  await menu.waitFor();
  assert.ok(Date.now() - started >= 200, "workspace opened too early");
  const current = menu.locator('[aria-current="page"]');
  await current.hover();
  await assert.rejects(menu.waitFor({ state: "hidden", timeout: 250 }), {
    name: "TimeoutError",
  });
  assert.equal(await current.innerText(), original);
  await trigger.click();
  await page.mouse.move(80, 120);
  await assert.rejects(menu.waitFor({ state: "hidden", timeout: 350 }), {
    name: "TimeoutError",
  });
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  assert.ok(await focused(trigger));
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  assert.ok(await focused(menu.getByRole("combobox")));
  await page.keyboard.press("Tab");
  assert.ok(await focused(menu.getByRole("searchbox")));
  await page.keyboard.press("Tab");
  assert.ok(await focused(current));
  await page.mouse.click(80, 120);
  await menu.waitFor({ state: "hidden" });
  assert.ok(await focused(trigger));

  const note = await page.locator(".note").boundingBox();
  const icon = await trigger.boundingBox();
  await page.mouse.move(note.x + 40, note.y + 40);
  await page.mouse.down();
  await page.mouse.move(icon.x + 12, icon.y + 12, { steps: 12 });
  await assert.rejects(menu.waitFor({ timeout: 400 }), {
    name: "TimeoutError",
  });
  await page.mouse.up();
  await page.mouse.move(80, 120);
  await page.keyboard.press("Control+z");
  await buttonFor(page, /^(复位视图|Reset view)$/).click();

  const longName = "中文画布 · A very long canvas name with a full tooltip";
  await title.dblclick();
  const input = page.getByRole("textbox", {
    name: /^(重命名画布|Rename canvas)$/,
  });
  await input.fill(longName);
  await page.keyboard.press("Enter");
  assert.equal(await title.getAttribute("title"), longName);
  assert.ok(
    await title.evaluate(
      (el) =>
        el.scrollWidth > el.clientWidth &&
        globalThis.getComputedStyle(el).textOverflow === "ellipsis",
    ),
  );
  await title.dblclick();
  await input.fill("cancel");
  await page.keyboard.press("Escape");
  assert.equal(await title.innerText(), longName);
  await buttonFor(page, /^(撤销|Undo)$/).click();
  assert.equal(await title.innerText(), original);
  await buttonFor(page, /^(重做|Redo)$/).click();
  await trigger.click();
  assert.equal(await current.innerText(), longName);
  await current.click();
  await menu.waitFor({ state: "hidden" });
}

async function checkTools(page) {
  const button = (name) => buttonFor(page, name);
  const reset = button(/^(复位视图|Reset view)$/);
  const notes = page.locator(".note");
  const first = notes.first();
  const start = await first.boundingBox();
  await button(/^(抓手|Hand)$/).click();
  await page.mouse.move(100, 110);
  await page.mouse.down();
  await page.mouse.move(160, 160, { steps: 10 });
  await page.mouse.up();
  await waitForState(
    async () => Math.abs((await first.boundingBox()).x - start.x - 60) < 1,
    "hand pan failed",
  );
  await button(/^(选择|Select)$/).click();
  await first.click();
  await page.locator(".react-flow__node.selected").waitFor();
  await reset.click();
  await button(/^(缩小|Zoom out)$/).click();
  await waitForState(
    async () => (await percentage(page).innerText()) !== "100%",
    "zoom out failed",
  );
  await button(/^(文本|Text)$/).click();
  await page.mouse.click(start.x + start.width / 2, start.y + start.height / 2);
  assert.equal(
    await notes.count(),
    1,
    "text tool created a node on another node",
  );
  await page.mouse.click(185, 140);
  const editor = page.getByRole("textbox");
  await editor.waitFor();
  assert.ok(await focused(editor));
  const created = notes.nth(1);
  const box = await created.boundingBox();
  assert.ok(
    Math.abs(box.x + box.width / 2 - 185) < 1 &&
      Math.abs(box.y + box.height / 2 - 140) < 1,
    "new node misses pointer",
  );
  await page.keyboard.insertText("第二个想法");
  await page.keyboard.press("Control+Enter");
  assert.equal(await created.locator(".note-text").innerText(), "第二个想法");
  assert.equal(
    await button(/^(选择|Select)$/).getAttribute("aria-pressed"),
    "true",
  );
  await reset.click();
  await waitForState(async () => {
    const b = await created.boundingBox();
    return (
      (await percentage(page).innerText()) === "100%" &&
      Math.abs(b.x - start.x) < 1 &&
      Math.abs(b.y - start.y) < 1
    );
  }, "reset did not center selected note");
  const undo = button(/^(撤销|Undo)$/);
  await undo.click();
  assert.equal(await created.locator(".note-text").innerText(), "");
  await undo.click();
  await created.waitFor({ state: "detached" });
  await page.keyboard.press("Control+Shift+z");
  await created.waitFor();
  await page.keyboard.press("Control+y");
  await page.getByText("第二个想法", { exact: true }).waitFor();

  await page.mouse.click(80, 120);
  await reset.click();
  await waitForState(async () => {
    const a = await first.boundingBox();
    const b = await created.boundingBox();
    return (
      Math.abs((a.x + b.x) / 2 - start.x) < 1 &&
      Math.abs((a.y + b.y) / 2 - start.y) < 1
    );
  }, "reset without selection did not center all notes");
  await page.mouse.move(55, 90);
  await page.mouse.down();
  await page.mouse.move(745, 510, { steps: 12 });
  await page.mouse.up();
  await waitForState(
    async () =>
      (await page.locator(".react-flow__node.selected").count()) === 2,
    "box selection failed",
  );
  const before = await Promise.all([
    first.boundingBox(),
    created.boundingBox(),
  ]);
  const bothMoved = async (offset) => {
    const after = await Promise.all([
      first.boundingBox(),
      created.boundingBox(),
    ]);
    return after.every((b, i) => Math.abs(b.x - before[i].x - offset) < 1);
  };
  await page.mouse.move(400, 300);
  await page.mouse.down();
  await page.mouse.move(435, 300, { steps: 10 });
  await page.mouse.up();
  await waitForState(() => bothMoved(35), "group drag failed");
  await undo.click();
  await waitForState(() => bothMoved(0), "group drag was not one undo");
  const settings = button(/^(设置|Settings)$/);
  await settings.click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await focused(settings));
}

async function checkSettingsDrag(page, window) {
  await window.evaluate((w) => w.setContentSize(1000, 700));
  await page.waitForFunction(
    () => globalThis.innerWidth === 1000 && globalThis.innerHeight === 700,
  );
  const panel = page.getByRole("dialog");
  const trigger = buttonFor(page, /^设置$/);
  const bounds = await window.evaluate((w) => w.getBounds());
  await trigger.click();
  const start = await panel.boundingBox();
  const top = await panel.locator(".settings-top").boundingBox();
  const x = Math.floor(top.x + top.width / 2);
  const y = Math.floor(top.y + top.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 80, y + 40);
  await page.mouse.up();
  const end = await panel.boundingBox();
  assert.ok(
    Math.abs(end.x - start.x - 80) <= 1 && Math.abs(end.y - start.y - 40) <= 1,
    `settings drag expected (+80,+40), from (${start.x},${start.y}) to (${end.x},${end.y})`,
  );
  await page.mouse.move(x, y);
  assert.deepEqual(
    await panel.boundingBox(),
    end,
    "drag continued after release",
  );
  const header = panel.locator(".settings-top");
  for (const [target, button] of [
    [header, "right"],
    [header, "middle"],
    [header.locator("button svg"), "left"],
    [panel.locator("nav button").first(), "left"],
    [buttonFor(panel, /^English$/), "left"],
    [panel.locator(".settings-foot button"), "left"],
  ]) {
    await target.hover();
    await page.mouse.down({ button });
    await page.mouse.move(x, y);
    await page.mouse.up({ button });
    assert.deepEqual(
      await panel.boundingBox(),
      end,
      `unexpected drag from ${target}`,
    );
  }
  await header.hover();
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  assert.deepEqual(await panel.boundingBox(), { ...start, x: 0, y: 0 });
  assert.deepEqual(await window.evaluate((w) => w.getBounds()), bounds);
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  assert.ok(await focused(trigger));
  await page.keyboard.press("Control+,");
  assert.deepEqual(await panel.boundingBox(), start);
  await page.keyboard.press("Escape");
  await panel.waitFor({ state: "hidden" });
  globalThis.console.log(
    `T16 settings (${start.x},${start.y}) → (${end.x},${end.y}), controls, top-left clamp and Esc passed`,
  );
}

async function checkLayout(page, window) {
  await checkSettingsDrag(page, window);
  for (const [width, height] of [
    [800, 600],
    [821, 400],
    [751, 400],
    [480, 320],
    [320, 200],
  ]) {
    await window.evaluate(
      (w, size) => w.setContentSize(...size),
      [width, height],
    );
    await page.waitForFunction(
      ([x, y]) => globalThis.innerWidth === x && globalThis.innerHeight === y,
      [width, height],
    );
    const toolbar = await page.locator(".canvas-toolbar").boundingBox();
    await percentage(page).click();
    assert.ok(await focused(zoomInput(page)));
    const zoom = await page.locator(".zoom-panel").boundingBox();
    assert.ok(
      Math.abs(toolbar.x + toolbar.width / 2 - width / 2) < 1,
      `toolbar off-center at ${width}`,
    );
    assert.ok(
      toolbar.x >= 0 &&
        zoom.x >= 0 &&
        zoom.x + zoom.width <= width &&
        zoom.y + zoom.height <= height,
    );
    assert.ok(
      toolbar.x + toolbar.width < zoom.x || toolbar.y + toolbar.height < zoom.y,
      `controls overlap at ${width}`,
    );
    await zoomInput(page).press("Escape");
    await buttonFor(page, /^(设置|Settings)$/).click();
    const dialog = await page.getByRole("dialog").boundingBox();
    assert.ok(
      dialog.x >= 0 &&
        dialog.y >= 0 &&
        Math.abs(dialog.x * 2 + dialog.width - width) < 2 &&
        Math.abs(dialog.y * 2 + dialog.height - height) < 2,
    );
    if (width === 800) {
      const panel = page.getByRole("dialog");
      const title = await page.locator("#settings-title").boundingBox();
      const x = title.x + 10;
      const y = title.y + 10;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 40, y + 50);
      assert.deepEqual(await panel.boundingBox(), {
        ...dialog,
        x: dialog.x + 40,
        y: dialog.y + 50,
      });
      await page.mouse.move(width - 1, height - 1);
      await page.mouse.up();
      const edge = await panel.boundingBox();
      assert.equal(edge.x + edge.width, width);
      assert.equal(edge.y + edge.height, height);
      await window.evaluate((w) => w.setContentSize(320, 200));
      await page.waitForFunction(() => globalThis.innerWidth === 320);
      const small = await panel.boundingBox();
      assert.ok(small.x >= 0 && small.x + small.width <= 320);
      assert.ok(small.y >= 0 && small.y + small.height <= 200);
      await buttonFor(panel, /^画布$/).click();
      const snap = panel.getByRole("switch", {
        name: /^(网格吸附|Snap to grid)$/,
      });
      await snap.click();
      assert.equal(await snap.getAttribute("aria-checked"), "true");
      await buttonFor(panel, /^恢复默认值$/).click();
      assert.equal(await snap.getAttribute("aria-checked"), "false");
      assert.deepEqual(await panel.boundingBox(), small);
      globalThis.console.log(
        `T16 bottom-right (${edge.x},${edge.y}), resized (${small.x},${small.y}) ${small.width}×${small.height}, switch and reset passed`,
      );
      await page.locator(".settings-top button").click();
      await panel.waitFor({ state: "hidden" });
      await window.evaluate((w) => w.setContentSize(800, 600));
      await page.waitForFunction(() => globalThis.innerWidth === 800);
      await buttonFor(page, /^(设置|Settings)$/).click();
      assert.deepEqual(await panel.boundingBox(), dialog);
    }
    await page.keyboard.press("Escape");
    for (const name of [/^(工作区|Workspace)$/]) {
      await buttonFor(page, name).click();
      const popup = page.locator(".tool-popup");
      await popup.waitFor();
      const box = await popup.boundingBox();
      assert.ok(
        box.x >= 0 &&
          box.y >= 34 &&
          box.x + box.width <= width &&
          box.y + box.height <= toolbar.y,
        `popup clipped at ${width}`,
      );
      assert.ok(
        await popup.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            (el.scrollHeight <= el.clientHeight ||
              globalThis.getComputedStyle(el).overflowY === "auto"),
        ),
        `menu overflow at ${width}`,
      );
      await page.keyboard.press("Escape");
    }
  }
  globalThis.console.log(
    "P02 workspace, toolbar, history, selected reset and 800–320px layouts passed",
  );
}

const profile = await mkdtemp(join(tmpdir(), "omniflow-smoke-"));
async function checkSettings(page, version) {
  const dialog = page.getByRole("dialog");
  const choose = (name) =>
    dialog.getByRole("button", { name, exact: true }).click();
  const theme = (expected) =>
    page.waitForFunction(
      (value) => globalThis.document.documentElement.dataset.theme === value,
      expected,
    );
  const content = await page.locator(".note-text").allTextContents();
  const trigger = page.locator("header button").first();
  await trigger.focus();
  await page.keyboard.press("Control+,");
  await choose("English");
  assert.equal(await trigger.getAttribute("aria-label"), "Minimize");
  assert.deepEqual(await page.locator(".note-text").allTextContents(), content);
  await choose("About");
  assert.ok((await dialog.innerText()).includes(version));
  await choose("Appearance");
  await choose("Light");
  await theme("light");
  await choose("System");
  for (const colorScheme of ["dark", "light"]) {
    await page.emulateMedia({ colorScheme });
    await theme(colorScheme);
  }
  await choose("Dark");
  await theme("dark");
  await choose("Canvas");
  await choose("Grid");
  await dialog.getByRole("switch", { name: "Snap to grid" }).click();
  await page
    .locator(".react-flow__background pattern circle")
    .waitFor({ state: "attached" });
  await choose("Interaction");
  await choose("Full");
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  assert.ok(await focused(trigger));
  await buttonFor(page, /^Zoom in$/).waitFor();
  await buttonFor(page, /Zoom percentage/).waitFor();
  await buttonFor(page, /^Reset view$/)
    .locator("svg")
    .waitFor();
  for (const name of ["Grid", "Dots", "Solid"]) {
    await page.mouse.click(80, 100, { button: "right" });
    await page.getByText(name, { exact: true }).click();
    const background = page.locator(".react-flow__background");
    if (name === "Solid") await background.waitFor({ state: "detached" });
    else
      await background
        .locator(name === "Grid" ? "pattern path" : "pattern circle")
        .waitFor({ state: "attached" });
  }
}
async function checkShortcuts(page) {
  const press = (key) => page.keyboard.press(key);
  const dialog = page.getByRole("dialog");
  const click = (name) =>
    dialog.getByRole("button", { name, exact: true }).click();
  const tool = async (key, name) => {
    await press(key);
    await page
      .locator(`.canvas-toolbar [aria-label="${name}"][aria-pressed=true]`)
      .waitFor();
  };
  await tool("h", "抓手");
  await tool("t", "文本");
  await tool("v", "选择");
  await press("Control+-");

  await waitForState(
    async () => (await percentage(page).innerText()) !== "100%",
    "zoom shortcut",
  );
  await press("Control+0");
  await waitForState(
    async () => (await percentage(page).innerText()) === "100%",
    "reset shortcut",
  );
  await page.evaluate(() => {
    for (const extra of [
      { isComposing: true },
      { keyCode: 229 },
      { repeat: true },
    ]) {
      globalThis.document.body.dispatchEvent(
        new globalThis.KeyboardEvent("keydown", {
          key: "h",
          bubbles: true,
          ...extra,
        }),
      );
    }
  });
  assert.equal(
    await buttonFor(page, /^选择$/).getAttribute("aria-pressed"),
    "true",
  );
  await page.mouse.click(80, 120);
  for (const target of [
    page.locator(".note").first(),
    page.locator("button.canvas-name"),
  ]) {
    await target.dblclick();
    const editor = page.getByRole("textbox");
    await editor.waitFor();
    await press("Control+,");
    await press("Shift+/");
    await press("h");
    assert.equal(await dialog.count(), 0);
    assert.ok(await focused(editor));
    assert.equal(
      await buttonFor(page, /^选择$/).getAttribute("aria-pressed"),
      "true",
    );
    await press("Escape");
  }
  await press("Shift+/");
  const search = dialog.getByRole("searchbox");
  await search.fill(" ctrl + y ");
  assert.deepEqual(await dialog.locator(".binding kbd").allTextContents(), [
    "Ctrl+Shift+Z",
    "Ctrl+Y",
  ]);
  await search.fill("Hand");
  assert.equal(await dialog.locator(".binding").count(), 1);
  await search.fill("抓手");
  await search.press("Control+,");
  assert.equal(await search.inputValue(), "抓手");
  await search.fill("");
  const filter = dialog.getByRole("combobox");
  await filter.selectOption("tools");
  assert.equal(await dialog.locator(".binding").count(), 3);
  await filter.selectOption("");
  await click("录制 抓手");
  await press("Escape");
  await click("录制 抓手");
  await press("v");
  const conflict = dialog.getByRole("alert");
  assert.match(await conflict.innerText(), /选择/);
  await click("取消");
  await click("录制 抓手");
  await press("v");
  await click("替换");
  await press("Escape");
  await tool("v", "抓手");
  assert.equal(await buttonFor(page, /^选择$/).getAttribute("title"), "选择");
  await press("Shift+/");
  await click("恢复默认 选择");
  assert.match(await conflict.innerText(), /抓手/);
  await click("替换");
  await click("恢复默认 抓手");
  await click("录制 抓手");
  await press("Control+Alt+k");
  await click("清除 文本");
  await press("Escape");
  assert.equal(
    await buttonFor(page, /^抓手$/).getAttribute("aria-keyshortcuts"),
    "Control+Alt+K",
  );
  await tool("v", "选择");
  await press("h");
  await press("t");
  assert.equal(
    await buttonFor(page, /^选择$/).getAttribute("aria-pressed"),
    "true",
  );
  await tool("Control+Alt+k", "抓手");
  await tool("v", "选择");
  globalThis.console.log(
    "T17 tools, view, input/IME guards, search, recording, conflict and clear passed",
  );
}

async function checkShortcutRestart(page) {
  await page.keyboard.press("Control+Alt+k");
  const hand = buttonFor(page, /^Hand$/);
  assert.equal(await hand.getAttribute("title"), "Hand (Ctrl+Alt+K)");
  assert.equal(await hand.getAttribute("aria-pressed"), "true");
  assert.equal(
    await buttonFor(page, /^Text$/).getAttribute("aria-keyshortcuts"),
    null,
  );
  await page.keyboard.press("Control+,");
  await buttonFor(page, /^Shortcuts$/).click();
  await buttonFor(page, /^Reset all shortcuts$/).click();
  await page.keyboard.press("Escape");
  await page.keyboard.press("t");
  assert.equal(
    await buttonFor(page, /^Text$/).getAttribute("aria-pressed"),
    "true",
  );
  await page.keyboard.press("v");
  globalThis.console.log(
    "T17 English bindings after restart, toolbar and reset all passed",
  );
}

async function checkRestart(page) {
  await checkShortcutRestart(page);
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  const grid = page.locator(".react-flow__background pattern path");
  assert.equal(await page.locator(".react-flow__background").count(), 0);
  assert.equal(await page.locator(".note").count(), 2);
  await page.getByText("第二个想法", { exact: true }).waitFor();
  await page.getByText("关闭前末次输入", { exact: true }).waitFor();
  await buttonFor(page, /^Workspace$/).click();
  await buttonFor(page, /^New canvas$/).click();
  await page
    .locator("button.canvas-name", { hasText: "Untitled canvas" })
    .waitFor();
  await grid.waitFor({ state: "attached" });
  const note = page.locator(".note");
  await page.keyboard.press("Control+,");
  await buttonFor(page, /^Interaction$/).click();
  assert.equal(
    await buttonFor(page, /^Full$/).getAttribute("aria-pressed"),
    "true",
  );
  await buttonFor(page, /^Canvas$/).click();
  assert.equal(
    await page
      .getByRole("switch", { name: /^(网格吸附|Snap to grid)$/ })
      .getAttribute("aria-checked"),
    "true",
  );
  await buttonFor(page, /^Close settings$/).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await waitForState(
    () =>
      note.evaluate((el) => {
        const box = el.getBoundingClientRect();
        return (
          Math.abs(box.x * 2 + box.width - globalThis.innerWidth) < 1 &&
          Math.abs(box.y * 2 + box.height - globalThis.innerHeight) < 1
        );
      }),
    "initial viewport not ready",
  );
  const start = await note.boundingBox();
  await note.click({ button: "right" });
  const nodeMenu = page.locator(".node-menu");
  await nodeMenu.waitFor();
  await page.keyboard.press("Escape");
  await nodeMenu.waitFor({ state: "detached" });
  assert.equal(await page.locator(".background-menu").count(), 0);
  await page.mouse.move(start.x + 60, start.y + 60);
  await page.mouse.down();
  await page.mouse.move(start.x + 94, start.y + 60, { steps: 10 });
  await page.mouse.up();
  await waitForState(async () => {
    // The node starts at world (0, 0). Its center snaps from 34 to 44.
    const box = await note.boundingBox();
    return Math.abs(box.x - start.x - 44) < 1 && Math.abs(box.y - start.y) < 1;
  }, "drag did not snap to 22 px grid");
  await page.keyboard.press("Control+z");
  await waitForState(
    async () => Math.abs((await note.boundingBox()).x - start.x) < 1,
    "undo snapped drag",
  );
  await page.mouse.click(80, 100);
  async function select(full) {
    const box = await note.boundingBox();
    await page.mouse.move(box.x - 30, box.y - 30);
    await page.mouse.down();
    await page.mouse.move(
      box.x + (full ? box.width + 30 : box.width / 2),
      box.y + (full ? box.height + 30 : box.height / 2),
      { steps: 12 },
    );
    await page.mouse.up();
  }
  const selected = page.locator(".react-flow__node.selected");
  await select(false);
  assert.equal(await selected.count(), 0);
  await select(true);
  await selected.waitFor();
  await page.mouse.click(80, 100);
  await page.keyboard.press("Control+,");
  await buttonFor(page, /^Restore defaults$/).click();
  await page.keyboard.press("Escape");
  await buttonFor(page, /^放大$/).waitFor();
  await grid.waitFor({ state: "attached" });
  await select(false);
  await selected.waitFor();
  globalThis.console.log(
    "P02/P09 preferences, restart, backgrounds, themes and selection passed",
  );
}
async function checkReset(page) {
  await page
    .locator(".react-flow__background pattern path")
    .waitFor({ state: "attached" });
  await buttonFor(page, /^工作区$/).click();
  await buttonFor(page, /^新建画布$/).click();
  await page
    .locator(".react-flow__background pattern circle")
    .waitFor({ state: "attached" });
  await page.keyboard.press("Control+,");
  await buttonFor(page, /^外观$/).click();
  assert.equal(
    await buttonFor(page, /^跟随系统$/).getAttribute("aria-pressed"),
    "true",
  );
  await buttonFor(page, /^操作$/).click();
  assert.equal(
    await buttonFor(page, /^部分框选$/).getAttribute("aria-pressed"),
    "true",
  );
  await buttonFor(page, /^画布$/).click();
  assert.equal(
    await page
      .getByRole("switch", { name: /^(网格吸附|Snap to grid)$/ })
      .getAttribute("aria-checked"),
    "false",
  );
  await buttonFor(page, /^关闭设置$/).click();
  for (const invalid of [
    "{",
    JSON.stringify({
      language: 42,
      theme: "sepia",
      background: [],
      snap: "true",
      selection: "invalid",
    }),
  ]) {
    await page.evaluate(
      (value) =>
        globalThis.localStorage.setItem("omniflow.preferences.v1", value),
      invalid,
    );
    await page.reload();
    await buttonFor(page, /^设置$/).click();
    await buttonFor(page, /^画布$/).click();
    assert.equal(
      await page
        .getByRole("switch", { name: /^(网格吸附|Snap to grid)$/ })
        .getAttribute("aria-checked"),
      "false",
    );
    assert.equal(
      await buttonFor(page, /^点阵$/).getAttribute("aria-pressed"),
      "true",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
  }
  globalThis.console.log(
    "P09 reset persisted and malformed preferences recovered",
  );
}
async function view(page) {
  return page.locator(".react-flow__viewport").evaluate((el) => {
    const m = new globalThis.DOMMatrix(
      globalThis.getComputedStyle(el).transform,
    );
    const { clientWidth, clientHeight } = el.closest(".react-flow");
    return [(clientWidth / 2 - m.e) / m.a, (clientHeight / 2 - m.f) / m.a, m.a];
  });
}
async function expectView(page, expected, label) {
  try {
    await waitForState(async () => {
      const actual = await view(page);
      return actual.every(
        (v, i) => Math.abs(v - expected[i]) < (i === 2 ? 0.00001 : 0.01),
      );
    }, label);
  } catch {
    assert.fail(`${label} expected ${expected}, got ${await view(page)}`);
  }
}
async function changeZoom(page, percent) {
  await percentage(page).click();
  await zoomInput(page).fill(String(percent));
  await zoomInput(page).press("Enter");
}
let restartView;
async function checkPersistence(page, app, window) {
  const open = () => buttonFor(page, /^工作区$/).click();
  const title = page.locator("button.canvas-name");
  await expectView(page, [0, 0, 1], "T19 new canvas");
  await page.mouse.move(150, 160);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(220, 195, { steps: 5 });
  await page.mouse.up({ button: "middle" });
  await changeZoom(page, 137);
  const a = await view(page);
  assert.ok(Math.abs(a[0]) > 10 && Math.abs(a[1]) > 10 && a[2] === 1.37);
  await title.dblclick();
  await page.locator("input.canvas-name").fill("新项目 A");
  await page.keyboard.press("Enter");
  await page.locator(".note").dblclick();
  await page.locator("textarea").fill("切换前末次输入");
  await open();
  const menu = page.locator(".workspace-popup");
  await menu.getByRole("searchbox").fill("untitled");
  assert.equal(await menu.locator("[aria-current]").count(), 0);
  await buttonFor(menu, /^Untitled canvas$/).click();
  await page.getByText("Untitled canvas", { exact: true }).waitFor();
  await open();
  await buttonFor(menu, /^新项目 A$/).click();
  await page.getByText("切换前末次输入", { exact: true }).waitFor();
  await expectView(page, a, "T19 A→B→A");
  await window.evaluate((w) => w.setContentSize(860, 640));
  await page.waitForFunction(
    () => globalThis.innerWidth === 860 && globalThis.innerHeight === 640,
  );
  await expectView(page, a, "T19 resized");
  const folder = join(profile, "local-project");
  await mkdir(folder);
  await app.evaluate(({ dialog }, path) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [path],
    });
  }, folder);
  await open();
  await buttonFor(menu, /^新建工作区$/).click();
  await page.getByText("从一个想法开始", { exact: true }).waitFor();
  await expectView(page, [0, 0, 1], "T19 new workspace");
  await page.mouse.move(140, 150);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(190, 210, { steps: 5 });
  await page.mouse.up({ button: "middle" });
  await changeZoom(page, 85);
  const local = await view(page);
  assert.ok(
    Math.abs(local[0]) > 10 && Math.abs(local[1]) > 10 && local[2] === 0.85,
  );
  await page.locator(".note").dblclick();
  await page.locator("textarea").fill("本地工作区草稿");
  const path = join(folder, ".omniflow");
  await rename(path, path + "-offline");
  await window.evaluate((w) => w.close());
  const alert = page.getByRole("alert");
  await alert.waitFor();
  assert.match(await alert.innerText(), /尚未保存/);
  await open();
  await menu.getByRole("combobox").selectOption({ label: "默认工作区" });
  await page.locator(".workspace-view:not([inert])").waitFor();
  await page.getByText("本地工作区草稿", { exact: true }).waitFor();
  await rename(path + "-offline", path);
  await buttonFor(alert, /^重试$/).click();
  await alert.waitFor({ state: "detached" });
  await open();
  await menu.getByRole("combobox").selectOption({ label: "默认工作区" });
  await page.getByText("切换前末次输入", { exact: true }).waitFor();
  await expectView(page, a, "T19 default workspace");
  await open();
  await buttonFor(menu, /^打开工作区$/).click();
  await page.getByText("本地工作区草稿", { exact: true }).waitFor();
  await expectView(page, local, "T19 reopened workspace");
  await page.keyboard.press("Control+z");
  await page.getByText("从一个想法开始", { exact: true }).waitFor();
  await page.keyboard.press("Control+y");
  await page.getByText("本地工作区草稿", { exact: true }).waitFor();
  await page.locator(".note").dblclick();
  await page.locator("textarea").fill("重启后可撤销");
  globalThis.console.log(
    "T18 workspace and canvas navigation, search, close veto and retry passed",
  );
}
async function run(phase) {
  const app = await electron.launch({
    executablePath: electronPath,
    args: [
      ".",
      "--force-device-scale-factor=1",
      "--user-data-dir=" + profile,
      ...(env.SMOKE_LANG ? ["--lang=" + env.SMOKE_LANG] : []),
    ],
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
    assert.equal(
      await page.locator("html").getAttribute("lang"),
      phase === "restart" ? "en" : "zh-CN",
    );
    const window = await app.browserWindow(page);
    assert.ok(await window.evaluate((w) => w.isVisible()));
    assert.equal(
      await page.evaluate(() => typeof globalThis.require),
      "undefined",
    );
    page.setDefaultTimeout(5000);
    await page.locator("button.canvas-name").waitFor();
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
    if (phase === "local") {
      const size = await page.evaluate(() => [
        globalThis.innerWidth,
        globalThis.innerHeight,
      ]);
      assert.notDeepEqual(size, [860, 640]);
      await expectView(page, restartView, "T19 immediate close and restart");
      globalThis.console.log(
        "T19 restored after immediate close",
        await view(page),
        "860×640 →",
        size,
      );
      await page.getByText("重启后可撤销", { exact: true }).waitFor();
      await page.keyboard.press("Control+z");
      await page.getByText("本地工作区草稿", { exact: true }).waitFor();
      await page.keyboard.press("Control+y");
      await page.getByText("重启后可撤销", { exact: true }).waitFor();
      globalThis.console.log(
        "T18 local workspace and history after restart passed",
      );
    } else if (phase === "reset") {
      await checkReset(page);
      await checkPersistence(page, app, window);
    } else if (phase === "restart") {
      await checkRestart(page);
    } else {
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
      await checkWorkspace(page);
      await checkTools(page);
      await checkLayout(page, window);
      await window.evaluate((w) => w.setContentSize(800, 600));
      await checkShortcuts(page);
      await checkSettings(
        page,
        await app.evaluate(({ app }) => app.getVersion()),
      );
    }
    if (phase === "initial") {
      await page.locator(".note").first().dblclick();
      await page.locator("textarea").fill("关闭前末次输入");
      await window.evaluate((w) => w.close());
    } else if (phase === "reset") {
      await changeZoom(page, 163);
      restartView = await view(page);
      assert.equal(restartView[2], 1.63);
      await window.evaluate((w) => w.close());
    } else await button(/^(关闭|Close)$/).click();
    await waitForState(
      () => child.exitCode !== null,
      "Close did not exit Electron",
    );
  } finally {
    if (child.exitCode === null)
      await app.evaluate(({ app }) => app.exit(1)).catch(() => child.kill());
  }
  assert.equal(child.exitCode, 0);
  globalThis.console.log("OmniFlow visible, Electron exited with code 0");
}
try {
  await run("initial");
  await run("restart");
  await run("reset");
  await run("local");
} finally {
  await rm(profile, { recursive: true, force: true, maxRetries: 5 });
}
