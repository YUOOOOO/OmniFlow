import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { env } from "node:process";
import { fileURLToPath } from "node:url";
import electronPath from "electron";
import { _electron as electron } from "playwright";
const cwd = fileURLToPath(new globalThis.URL(".", import.meta.url));
for (const dpr of [1, 1.25])
  for (const zh of [true, false]) {
    const profile = await mkdtemp(cwd + "t23-profile-");
    let app;
    try {
      app = await electron.launch({
        executablePath: electronPath,
        cwd,
        args: [
          ".",
          "--force-device-scale-factor=" + dpr,
          "--user-data-dir=" + profile,
        ],
        env: { ...env, ELECTRON_RENDERER_URL: "" },
      });
      const page = await app.firstWindow();
      page.setDefaultTimeout(6000);
      const notes = page.locator(".react-flow__node");
      const target = notes.first();
      await target.waitFor();
      if (!zh) {
        await page.evaluate(() =>
          globalThis.localStorage.setItem(
            "omniflow.preferences.v1",
            JSON.stringify({ language: "en" }),
          ),
        );
        await page.reload();
        await target.waitFor();
      }
      assert.equal(await page.evaluate(() => globalThis.devicePixelRatio), dpr);
      const mouse = page.mouse;
      await mouse.click(160, 140, { button: "right" });
      await page
        .locator(".context-menu")
        .getByText(zh ? "添加节点" : "Add node")
        .click();
      await page.locator(".app-picker button").first().click();
      const input = page.locator("textarea");
      await input.fill("T23");
      await input.press("Escape");
      const added = notes.filter({ hasText: "T23" });
      const start = await added.boundingBox();
      const other = await target.boundingBox();
      const center = (b) => b.y + b.height / 2;
      const guides = page.locator(".smart-guide");
      const waitCenter = (y) =>
        page.waitForFunction(
          (expected) =>
            Array.from(
              globalThis.document.querySelectorAll(".react-flow__node"),
            ).some((node) => {
              const box = node.getBoundingClientRect();
              return (
                node.textContent.includes("T23") &&
                Math.abs(box.y + box.height / 2 - expected) < 1
              );
            }),
          y,
        );
      async function drag() {
        await mouse.move(start.x + start.width / 2, center(start));
        await mouse.down();
        await mouse.move(start.x + start.width / 2 + 25, center(other) + 4, {
          steps: 8,
        });
      }
      await drag();
      await guides.first().waitFor({ state: "attached" });
      await waitCenter(center(other));
      assert.ok(
        Math.abs(center(await added.boundingBox()) - center(other)) < 1,
      );
      await page.keyboard.press("Escape");
      await guides.first().waitFor({ state: "detached" });
      await mouse.up();
      assert.ok(
        Math.abs(center(await added.boundingBox()) - center(start)) < 1,
      );
      await drag();
      await guides.first().waitFor({ state: "attached" });
      await mouse.up();
      await guides.first().waitFor({ state: "detached" });
      assert.ok(
        Math.abs(center(await added.boundingBox()) - center(other)) < 1,
      );
      await page.keyboard.press("Control+z");
      await page.waitForFunction(
        (y) =>
          Array.from(
            globalThis.document.querySelectorAll(".react-flow__node"),
          ).some(
            (n) =>
              n.textContent.includes("T23") &&
              Math.abs(n.getBoundingClientRect().y - y) < 1,
          ),
        start.y,
      );
      await page.keyboard.press("Control+,");
      await page
        .locator(".settings-dialog nav")
        .getByText(zh ? "画布" : "Canvas", { exact: true })
        .click();
      const toggle = page.getByRole("switch", {
        name: zh ? "智能吸附" : "Smart guides",
      });
      assert.equal(await toggle.getAttribute("aria-checked"), "true");
      await toggle.click();
      await page.keyboard.press("Escape");
      await drag();
      assert.equal(await guides.count(), 0);
      await mouse.up();
      assert.ok(
        Math.abs(center(await added.boundingBox()) - center(other)) > 2,
      );
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0].setSize(320, 200),
      );
      await page.waitForFunction(() => globalThis.innerWidth < 400);
      globalThis.console.log(
        await page.evaluate(() => [
          globalThis.innerWidth,
          globalThis.innerHeight,
        ]),
      );
      await page.keyboard.press("Control+,");
      await page
        .locator(".settings-dialog nav")
        .getByText(zh ? "画布" : "Canvas", { exact: true })
        .click();
      await toggle.click();
      assert.equal(await toggle.getAttribute("aria-checked"), "true");
      assert.ok(
        await page.evaluate(() => {
          const dialog = globalThis.document.querySelector(".settings-dialog");
          const r = dialog.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.top >= 0 &&
            r.right <= globalThis.innerWidth &&
            r.bottom <= globalThis.innerHeight &&
            [dialog, ...dialog.querySelectorAll(".setting-row")].every(
              (el) => el.scrollWidth <= el.clientWidth + 1,
            )
          );
        }),
      );
      globalThis.console.log("T23 passed", dpr, zh ? "zh" : "en");
    } finally {
      await app?.close();
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  }
