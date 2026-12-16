import { URL } from "node:url";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { argv } from "node:process";
const legacy = createRequire(join(argv[2], "apps/desktop/package.json"));
const { GitHubProvider } = legacy(
  "electron-updater/out/providers/GitHubProvider.js",
);
const { build, version: old } = legacy("./package.json");
assert.equal(old, "0.1.0");
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url)),
);
const folder = argv[3];
const tag = version;
const base =
  "/" + build.publish[0].owner + "/" + build.publish[0].repo + "/releases";
const download = base + "/download/" + tag + "/";
const executor = {
  async request({ path }) {
    if (path === base + ".atom")
      return (
        '<feed><entry><title>OmniFlow</title><link href="https://github.com' +
        base +
        "/tag/" +
        tag +
        '"/><content>Update</content></entry></feed>'
      );
    if (path === base + "/latest") return JSON.stringify({ tag_name: tag });
    assert.equal(path, download + "latest.yml");
    return readFileSync(join(folder, "latest.yml"), "utf8");
  },
};
const provider = new GitHubProvider(
  build.publish[0],
  { allowPrerelease: false, fullChangelog: false },
  { platform: "win32", executor },
);
const info = await provider.getLatestVersion();
assert.equal(info.version, version);
const files = provider.resolveFiles(info);
assert.equal(files.length, 1);
const installer = readdirSync(folder).find(
  (name) => name.endsWith(".exe") && !name.includes("Portable"),
);
assert.ok(installer);
assert.equal(
  files[0].url.href,
  "https://github.com" + download + installer.replaceAll(" ", "-"),
);
const bytes = readFileSync(join(folder, installer));
assert.equal(files[0].info.size, bytes.length);
assert.equal(
  files[0].info.sha512,
  createHash("sha512").update(bytes).digest("base64"),
);
assert.ok(statSync(join(folder, installer + ".blockmap")).size > 0);
assert.ok(
  statSync(join(folder, "OmniFlow-Portable-" + version + ".exe")).size > 0,
);
