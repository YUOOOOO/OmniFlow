import { it, expect } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { repository } from "../src/main/repository";
it("stages literal paths, commits, switches and syncs a temporary repository", async () => {
  const root = mkdtempSync(join(tmpdir(), "of-git-"));
  try {
    const git = (...args: string[]) =>
      execFileSync("git", args, { cwd: root, windowsHide: true });
    git("init", "-b", "main");
    git("config", "user.name", "Test");
    git("config", "user.email", "test@example.invalid");
    git("config", "commit.gpgSign", "false");
    const file = "中文 a.txt";
    writeFileSync(join(root, file), "first");
    const run = (action: string, value = "") =>
      repository(root, { action, value, path: "" });
    expect((await run("diff", file)).diff).toContain("+first");
    await run("stage", file);
    expect((await run("cached", file)).diff).toContain("+first");
    expect((await run("commit", "first")).changes).toEqual([]);
    const history = (await run("history")).history!;
    expect(history[0].subject).toBe("first");
    expect((await run("show", history[0].hash)).diff).toContain("+first");
    await run("createBranch", "trial");
    await run("switch", "main");
    expect((await run("switch", "trial")).branch).toBe("trial");
    git("init", "--bare", ".git/remote");
    git("remote", "add", "origin", join(root, ".git/remote"));
    git("push", "-u", "origin", "trial");
    await run("pull");
    await run("push");
    await expect(
      repository(root, { action: "status", path: "..", value: "" }),
    ).rejects.toThrow();
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 60000);
