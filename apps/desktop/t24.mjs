import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { env } from "node:process";
import { fileURLToPath } from "node:url";
import executablePath from "electron";
import { _electron as electron } from "playwright";
for (const dpr of [1, 1.25])
  for (const zh of [true, false]) {
    const profile = await mkdtemp(join(tmpdir(), "omniflow-t24-"));
    let app, page;
    async function launch() {
      app = await electron.launch({
        executablePath,
        cwd: fileURLToPath(new globalThis.URL(".", import.meta.url)),
        args: [
          ".",
          `--force-device-scale-factor=${dpr}`,
          `--user-data-dir=${profile}`,
        ],
        env: { ...env, ELECTRON_RENDERER_URL: "" },
      });
      page = await app.firstWindow();
      page.setDefaultTimeout(6000);
      await page.waitForSelector(".note,.group-frame");
      assert.equal(await page.evaluate(() => globalThis.devicePixelRatio), dpr);
    }
    const right = { button: "right" };
    async function choose(c, e) {
      const menu = page.locator(".context-menu");
      await menu.waitFor();
      assert.ok(
        await menu.evaluate((m) => {
          const r = m.getBoundingClientRect();
          return (
            r.left >= 0 &&
            r.top >= 0 &&
            r.right <= globalThis.innerWidth &&
            r.bottom <= globalThis.innerHeight &&
            [m, ...m.querySelectorAll("button")].every(
              (b) =>
                b.scrollWidth <= b.clientWidth &&
                b.scrollHeight <= b.clientHeight,
            )
          );
        }),
      );
      await menu.getByRole("button", { name: zh ? c : e, exact: true }).click();
    }
    const frame = () => page.locator(".group-frame");
    const title = () => page.locator(".group-title");
    const notes = () => page.locator(".note");
    const key = (k) => page.keyboard.press(k);
    try {
      await launch();
      if (!zh) {
        await page.evaluate(() =>
          globalThis.localStorage.setItem(
            "omniflow.preferences.v1",
            JSON.stringify({ language: "en" }),
          ),
        );
        await page.reload();
        await notes().waitFor();
      }
      await page.mouse.click(230, 190, right);
      await choose("添加节点", "Add node");
      await page.locator(".app-picker button").first().click();
      await page.locator("textarea").fill("T24");
      await key("Escape");
      await page.mouse.click(90, 300, right);
      await choose("全选", "Select all");
      await key("Control+g");
      await frame().waitFor();
      assert.equal(await page.locator(".note-actions,.note-resize").count(), 0);
      if (env.OMNIFLOW_GROUP_GUIDES === "1") {
        const viewport = await page.evaluate(() => ({
          w: globalThis.innerWidth,
          h: globalThis.innerHeight,
        }));
        await page.mouse.click(viewport.w - 75, viewport.h - 120, right);
        await choose("添加节点", "Add node");
        await page.locator(".app-picker button").first().click();
        await page.locator("textarea").fill("External target");
        await key("Escape");
        const target = await notes()
          .filter({ hasText: "External target" })
          .boundingBox();
        const items = [frame(), notes().nth(0), notes().nth(1)];
        const boxes = () =>
          Promise.all(items.map((item) => item.boundingBox()));
        const initial = await boxes();
        const start = await title().boundingBox();
        const x = start.x + start.width / 2,
          y = start.y + start.height / 2;
        const dy = target.y - initial[0].y - initial[0].height;
        assert.ok(Math.abs(dy) > 8);
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 35, y + dy + 4, { steps: 12 });
        const guide = page.locator(".smart-guide").first();
        await guide.waitFor({ state: "attached" });
        await page.mouse.up();
        await guide.waitFor({ state: "detached" });
        const moved = await boxes();
        const dx = moved[0].x - initial[0].x;
        for (const [i, b] of moved.entries()) {
          assert.ok(
            Math.abs(b.y - initial[i].y - dy) < 1.5,
            JSON.stringify({ i, b, initial, dy, target }),
          );
          assert.ok(Math.abs(b.x - initial[i].x - dx) < 1.5);
        }
        await key("Control+z");
        await page.waitForFunction(
          (top) =>
            Math.abs(
              globalThis.document
                .querySelector(".group-frame")
                .getBoundingClientRect().top - top,
            ) < 1.5,
          initial[0].y,
        );
        for (const [i, b] of (await boxes()).entries()) {
          assert.ok(
            Math.abs(b.y - initial[i].y) < 1.5 &&
              Math.abs(b.x - initial[i].x) < 1.5,
          );
        }
        globalThis.console.log("T23+T24 OK", zh ? "zh" : "en", dpr, { dx, dy });
        continue;
      }
      async function drag(locator, dx, dy) {
        const b = await locator.boundingBox();
        const x = b.x + b.width / 2,
          y = b.y + b.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + dx, y + dy, { steps: 10 });
        await page.mouse.up();
        await page.evaluate(
          () =>
            new Promise((resolve) =>
              globalThis.requestAnimationFrame(() =>
                globalThis.requestAnimationFrame(resolve),
              ),
            ),
        );
      }
      const before = await notes().first().boundingBox();
      await drag(title(), 40, 25);
      assert.ok(
        Math.abs((await notes().first().boundingBox()).x - before.x - 40) < 2,
      );
      await key("Control+z");
      await title().click(right);
      await choose("调整尺寸", "Resize");
      await drag(page.locator(".note-resize"), 50, 40);
      const scaledWidth = (await notes().first().boundingBox()).width;
      const frameWidth = (await frame().boundingBox()).width;
      assert.ok(
        Math.abs(
          scaledWidth - (before.width * frameWidth) / (frameWidth - 50),
        ) < 2,
        `scaled width ${scaledWidth}`,
      );
      await key("Escape");
      await key("Control+z");
      await title().click();
      await key("Control+c");
      await key("Control+v");
      await frame().nth(1).waitFor();
      assert.equal(await notes().count(), 4);
      await key("Control+z");
      await frame().nth(1).waitFor({ state: "detached" });
      await title().click(right);
      await choose("解组", "Ungroup");
      await frame().waitFor({ state: "detached" });
      await page.mouse.click(90, 300, right);
      await choose("全选", "Select all");
      await notes().first().click(right);
      await choose("创建容器组", "Create container");
      await title().click(right);
      await choose("虚线边框", "Dashed border");
      await title().click(right);
      await choose("透明背景", "Clear background");
      await title().click(right);
      await choose("重命名", "Rename");
      await page.locator(".group-frame input").fill("Studio");
      await key("Enter");
      await title().click(right);
      await choose("折叠", "Collapse");
      await title().click(right);
      await choose("展开", "Expand");
      let child = notes().filter({ hasText: "T24" });
      await child.waitFor();
      const start = await child.boundingBox();
      const container = await frame().boundingBox();
      await drag(child, 0, container.y + container.height - start.y - 4);
      const outside = await child.boundingBox();
      assert.ok(Math.abs(outside.y - container.y - container.height) < 2);
      await title().click(right);
      await choose("折叠", "Collapse");
      assert.equal(await notes().count(), 1);
      await title().click(right);
      await choose("展开", "Expand");

      const compact = await frame().boundingBox();
      const anchor = await notes().first().boundingBox();
      const centre = (b) => [b.x + b.width / 2, b.y + b.height / 2];
      const dropAt = async (x, y) => {
        const [cx, cy] = centre(await child.boundingBox());
        await drag(child, x - cx, y - cy);
      };
      assert.ok(
        compact.width < container.width && compact.height < container.height,
      );
      for (let round = 1; round <= 3; round++) {
        await dropAt(
          compact.x + compact.width - 30,
          compact.y + compact.height - 25,
        );
        const expanded = await frame().boundingBox();
        const inside = await child.boundingBox();
        assert.deepEqual(await notes().first().boundingBox(), anchor);
        await dropAt(
          expanded.x + expanded.width - 65,
          expanded.y + expanded.height + 24,
        );
        const shrunk = await frame().boundingBox();
        globalThis.console.log(
          "cycle",
          dpr,
          round,
          JSON.stringify({
            expanded,
            shrunk,
            anchor: centre(anchor),
            inside: centre(inside),
            outside: centre(await child.boundingBox()),
          }),
        );
        assert.ok(
          expanded.width > compact.width && expanded.height > compact.height,
        );
        assert.deepEqual(shrunk, compact);
        assert.deepEqual(await notes().first().boundingBox(), anchor);
      }
      await app.close();
      await launch();
      await page.waitForFunction(
        (expected) =>
          globalThis.document
            .querySelector(".group-frame")
            ?.getBoundingClientRect().width === expected,
        compact.width,
      );
      assert.deepEqual(await frame().boundingBox(), compact);
      child = notes().filter({ hasText: "T24" });
      await child.waitFor();

      const viewportWidth = await page.evaluate(() => globalThis.innerWidth);
      await page.mouse.click(viewportWidth - 90, 135, right);
      await choose("添加节点", "Add node");
      await page.locator(".app-picker button").first().click();
      await page.locator("textarea").fill("Second");
      await key("Escape");
      const second = () => notes().filter({ hasText: "Second" });
      const origin = await second().boundingBox();
      await dropAt(compact.x + 50, compact.y + 15);
      const resident = await notes().first().boundingBox();
      const first = await child.boundingBox();
      const initial = await frame().boundingBox();
      await drag(
        second(),
        centre(first)[0] - centre(origin)[0],
        centre(first)[1] - centre(origin)[1],
      );
      const placed = await second().boundingBox();
      const grown = await frame().boundingBox();
      const overlap = (a, b) =>
        Math.max(
          0,
          Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
        ) *
        Math.max(
          0,
          Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y),
        );
      const area = overlap(first, placed);
      globalThis.console.log({ initial, grown, area, first, placed });
      assert.equal(area, 0);
      assert.ok(resident.y - first.y - first.height >= 23);
      assert.ok(placed.y - grown.y >= 51);
      assert.deepEqual(await notes().first().boundingBox(), resident);
      assert.deepEqual(await child.boundingBox(), first);
      assert.ok(grown.width > initial.width || grown.height > initial.height);
      await app.close();
      await launch();
      await second().waitFor();
      assert.deepEqual(await second().boundingBox(), placed);
      assert.deepEqual(await frame().boundingBox(), grown);
      await key("Control+z");
      await page.waitForFunction((expected) => {
        const rect = globalThis.document
          .querySelector(".group-frame")
          ?.getBoundingClientRect();
        return (
          rect &&
          Object.entries(expected).every(([key, value]) => rect[key] === value)
        );
      }, initial);
      assert.deepEqual(await frame().boundingBox(), initial);
      assert.deepEqual(await second().boundingBox(), origin);
      await title().click(right);
      await choose("折叠", "Collapse");
      assert.equal(await notes().count(), 1);
      await second().waitFor();
      await key("Control+z");
      await second().click();
      await key("Delete");
      await second().waitFor({ state: "detached" });

      await title().click(right);
      await choose("折叠", "Collapse");
      await notes().first().waitFor({ state: "detached" });
      await app.close();
      await launch();
      assert.ok(
        await page
          .locator(".group-frame.clear")
          .evaluate((n) => n.style.borderStyle === "dashed"),
      );
      assert.equal(await title().textContent(), "Studio");
      assert.equal(await notes().count(), 0);
      await key("Control+z");
      await notes().nth(1).waitFor();
      assert.ok(await notes().filter({ hasText: "T24" }).count());
      await title().click(right);
      await choose("聚焦", "Focus");
      await page.waitForFunction(() => {
        const r = globalThis.document
          .querySelector(".group-frame")
          .getBoundingClientRect();
        return (
          Math.abs(r.left + r.width / 2 - globalThis.innerWidth / 2) < 3 &&
          Math.abs(r.top + r.height / 2 - globalThis.innerHeight / 2) < 3
        );
      });
      globalThis.console.log("T24 OK", zh ? "zh" : "en", dpr);
    } finally {
      await app?.close();
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  }
