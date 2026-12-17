import { readFile, stat } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { check, record } from "./validation";
import { localPath } from "./paths";
import type { GitState } from "../workspace";
const pending = new Set<string>();
export async function repository(
  root: string,
  input: unknown,
): Promise<GitState> {
  check(
    record(input) &&
      typeof input.value === "string" &&
      input.value.length < 4096,
  );
  const cwd = localPath(root, input.path);
  const run = async (...args: string[]) =>
    (
      await promisify(execFile)("git", ["--literal-pathspecs", ...args], {
        cwd,
        windowsHide: true,
        timeout: 60000,
        maxBuffer: 4 * 1024 * 1024,
        env: {
          ...process.env,
          GIT_TERMINAL_PROMPT: "0",
          GCM_INTERACTIVE: "never",
        },
      })
    ).stdout;
  check(!pending.has(cwd), "conflict");
  pending.add(cwd);
  try {
    check((await run("rev-parse", "--show-prefix")).trim() === "");
    const value = input.value;
    const status = async () => {
      const rows = (
        await run(
          "status",
          "--porcelain=v1",
          "-z",
          "--no-renames",
          "--untracked-files=all",
        )
      )
        .split("\0")
        .filter(Boolean);
      return rows
        .map((row) => ({ path: row.slice(3), status: row.slice(0, 2) }))
        .filter((item) => !item.path.startsWith(".omniflow/"));
    };
    let history: GitState["history"];
    let diff = "";
    switch (input.action) {
      case "history": {
        const fields = (
          await run(
            "log",
            "--all",
            "-60",
            "-z",
            "--format=%H%x00%s%x00%an%x00%as",
          )
        ).split("\0");
        history = [];
        for (let i = 0; i + 3 < fields.length; i += 4)
          history.push({
            hash: fields[i],
            subject: fields[i + 1],
            author: fields[i + 2],
            date: fields[i + 3],
          });
        break;
      }
      case "show":
        check(/^[0-9a-f]{40,64}$/.test(value));
        diff = await run(
          "show",
          "--no-ext-diff",
          "--no-textconv",
          "--format=",
          value,
          "--",
        );
        break;
      case "createBranch":
        check(value && !value.startsWith("-"));
        await run("check-ref-format", "--branch", value);
        await run("switch", "-c", value);
        break;
      case "status":
        break;
      case "pull":
        await run("pull", "--ff-only");
        break;
      case "push":
        await run("push");
        break;
      case "switch":
        check(value && !value.startsWith("-"));
        await run("switch", "--", value);
        break;
      case "commit":
        check(value.trim());
        await run("commit", "-m", value);
        break;
      case "stage":
      case "unstage":
      case "diff":
      case "cached": {
        const item = (await status()).find((item) => item.path === value);
        check(item);
        if (input.action === "stage") await run("add", "--", value);
        else if (input.action === "unstage")
          await run("reset", "--quiet", "--", value);
        else if (item.status === "??") {
          const file = localPath(cwd, value, false);
          check((await stat(file)).size < 1024 * 1024);
          const source = await readFile(file, "utf8");
          check(!source.includes("\0"));
          diff = source
            .split("\n")
            .map((line) => "+" + line)
            .join("\n");
        } else
          diff = await run(
            "diff",
            "--no-ext-diff",
            "--no-textconv",
            ...(input.action === "cached" ? ["--cached"] : []),
            "--",
            value,
          );
        break;
      }
      default:
        throw new Error("action");
    }
    const branch = (await run("branch", "--show-current")).trim();
    const branches = (await run("branch", "--format=%(refname:short)"))
      .trim()
      .split(/\r?\n/)
      .filter(Boolean);
    return { branch, branches, changes: await status(), diff, history };
  } finally {
    pending.delete(cwd);
  }
}
