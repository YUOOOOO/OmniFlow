import { openSync, closeSync, readSync, fstatSync } from "node:fs";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
} from "node:fs";
import { join, isAbsolute } from "node:path";
import { layerState } from "@omniflow/core";
import type { DshState, DocumentState, TerminalTarget } from "../workspace";
import { check, record } from "./validation";
import { appRequest, localPath } from "./paths";
import type { WorkspaceStore } from "./workspace-store";
type Job = {
  target: TerminalTarget;
  state: DshState;
  child?: ChildProcess;
  file: string;
};
const limit = 1024 * 1024;
function checkpoint(job: Job) {
  try {
    const temp = job.file + ".tmp";
    writeFileSync(temp, JSON.stringify(job.state));
    renameSync(temp, job.file);
  } catch {
    console.error("dsh:checkpoint", "storage");
  }
}
function restore(file: string): DshState {
  const initial: DshState = {
    path: "",
    role: "",
    session: "",
    output: "",
    step: 0,
    status: "idle",
  };
  if (!existsSync(file)) return initial;
  try {
    const state: unknown = JSON.parse(readFileSync(file, "utf8"));
    if (
      record(state) &&
      typeof state.path === "string" &&
      typeof state.role === "string" &&
      typeof state.session === "string" &&
      typeof state.output === "string" &&
      typeof state.step === "number" &&
      typeof state.status === "string" &&
      [
        "running",
        "done",
        "failed",
        "missing",
        "stopped",
        "incompatible",
        "interrupted",
      ].includes(state.status)
    )
      return {
        ...initial,
        ...state,
        prompt: typeof state.prompt === "string" ? state.prompt : "",
        previous: Array.isArray(state.previous)
          ? state.previous
              .filter(
                (item) =>
                  record(item) &&
                  typeof item.prompt === "string" &&
                  typeof item.answer === "string",
              )
              .slice(-20)
          : [],
        status:
          state.status === "running"
            ? "interrupted"
            : (state.status as DshState["status"]),
      };
  } catch {
    console.error("dsh:restore", "storage");
  }
  return { ...initial, status: "incompatible" };
}
function finish(job: Job, status: DshState["status"]) {
  const child = job.child;
  job.child = undefined;
  job.state.status = status;
  if (child && child.exitCode === null) child.kill();
  checkpoint(job);
}
export class Harness {
  private jobs = new Map<string, Job>();
  private enabled = true;
  constructor(
    private store: WorkspaceStore,
    private directory: string,
  ) {}
  setEnabled(enabled: unknown) {
    check(typeof enabled === "boolean");
    this.enabled = enabled;
    if (!enabled) this.dispose();
    return enabled;
  }
  dispose() {
    for (const job of this.jobs.values()) if (job.child) finish(job, "stopped");
    this.jobs.clear();
  }
  sync(doc: DocumentState) {
    for (const [key, job] of this.jobs) {
      const target = job.target;
      if (
        doc.workspaceId === target.workspaceId &&
        doc.canvasId === target.canvasId &&
        !doc.history.current.nodes.some(
          (n) =>
            n.id === target.id && n.app?.type === "dsh" && n.app.version === 1,
        )
      ) {
        if (job.child) finish(job, "stopped");
        this.jobs.delete(key);
      }
    }
  }
  request(input: unknown) {
    check(this.enabled && record(input));
    const target = appRequest(input);
    const key = JSON.stringify(target);
    let job = this.jobs.get(key);

    const { root, nodes } = this.store.appContext(target, "dsh");
    if (!job) {
      mkdirSync(this.directory, { recursive: true });
      const file = join(
        this.directory,
        createHash("sha256").update(key).digest("hex") + ".json",
      );
      job = { file, target, state: restore(file) };
      this.jobs.set(key, job);
    }
    if (input.action === "state") return job.state;
    if (input.action === "stop") {
      if (job.child) finish(job, "stopped");
      return job.state;
    }
    check(
      input.action === "start" &&
        !job.child &&
        !layerState(nodes).locked.has(target.id) &&
        typeof input.role === "string" &&
        input.role.length <= 200 &&
        typeof input.prompt === "string" &&
        input.prompt.trim() &&
        input.prompt.length <= 32000 &&
        typeof input.path === "string" &&
        typeof input.resume === "boolean" &&
        typeof input.noteId === "string",
    );
    const cwd = localPath(root, input.path);
    let task = (input.role ? "Role: " + input.role + "\n" : "") + input.prompt;
    if (input.noteId) {
      const note = nodes.find(
        (n) =>
          n.id === input.noteId &&
          n.app?.type === "notes" &&
          n.app.version === 1,
      );
      check(
        note && note.text === input.noteText && note.text.length <= 100000,
        "conflict",
      );
      task += "\n\nReference note:\n" + note.text;
    }
    if (input.attachment !== undefined) {
      const ref = input.attachment;
      check(
        !input.noteId &&
          record(ref) &&
          typeof ref.text === "string" &&
          ref.text.length > 0 &&
          ref.text.length <= 100000,
      );
      const source = nodes.find((n) => n.id === ref.source);
      check(source?.app?.version === 1, "conflict");
      if (ref.kind === "selection") {
        check(
          source.app.type === "notes" &&
            typeof ref.start === "number" &&
            Number.isSafeInteger(ref.start) &&
            ref.start >= 0 &&
            source.text.slice(ref.start, ref.start + ref.text.length) ===
              ref.text,
          "conflict",
        );
        task += "\n\nSelected passage:\n" + ref.text;
      } else {
        check(
          ref.kind === "file" &&
            source.app.type === "files" &&
            typeof ref.path === "string",
        );
        const fd = openSync(localPath(root, ref.path, false), "r");
        try {
          const size = fstatSync(fd).size;
          check(size <= 512 * 1024);
          const data = Buffer.alloc(size);
          check(
            readSync(fd, data) === size &&
              !data.includes(0) &&
              data.toString("utf8") === ref.text,
            "conflict",
          );
        } finally {
          closeSync(fd);
        }
        task += "\n\nReference file: " + ref.path + "\n" + ref.text;
      }
    }
    const session = input.resume ? job.state.session : "";
    if (input.resume)
      check(
        /^session-[\w-]+$/.test(session) &&
          job.state.path === input.path &&
          job.state.role === input.role,
      );
    const previous = session ? [...(job.state.previous ?? [])] : [];
    if (session && (job.state.output || job.state.prompt))
      previous.push({
        prompt: job.state.prompt ?? "",
        answer: job.state.output,
      });
    let size = 0;
    const recent = previous
      .slice(-20)
      .reverse()
      .filter((turn) => {
        size += turn.prompt.length + turn.answer.length;
        return size <= 2 * limit;
      })
      .reverse();
    job.state = {
      prompt: input.prompt,
      previous: recent,
      status: "running",
      session,
      path: input.path,
      role: input.role,
      output: "",
      step: 0,
    };
    checkpoint(job);
    this.run(job, cwd, task);
    return job.state;
  }
  private run(job: Job, cwd: string, task: string) {
    const cli =
      process.env.OMNIFLOW_DSH_CLI ??
      join(
        process.env.APPDATA ?? "",
        "npm/node_modules/@deepseek-ai/dsh/lib/bin.js",
      );
    if (!isAbsolute(cli) || !existsSync(cli)) return finish(job, "missing");
    const state = job.state;
    const args = [
      cli,
      "headless",
      "--json",
      "--permission-mode",
      "read-only",
      "--approval-policy",
      "never",
    ];
    if (state.session) args.push("--session-id", state.session);
    const node =
      process.env.OMNIFLOW_DSH_NODE ??
      join(process.env.ProgramFiles ?? "C:/Program Files", "nodejs/node.exe");
    if (!isAbsolute(node) || !existsSync(node)) return finish(job, "missing");
    const child = spawn(node, [...args, "-"], {
      cwd,
      windowsHide: true,
      stdio: ["pipe", "pipe", "ignore"],
    });
    job.child = child;
    let buffer = "";
    let complete = false;
    child.on("error", () => {
      if (job.child === child) finish(job, "missing");
    });
    child.stdin.on("error", () => {
      if (job.child === child) finish(job, "failed");
    });
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      if (job.child !== child) return;
      buffer += chunk;
      if (buffer.length > limit * 2) return finish(job, "incompatible");
      const rows = buffer.split("\n");
      buffer = rows.pop() ?? "";
      try {
        for (const row of rows) {
          if (!row.trim()) continue;
          const event: unknown = JSON.parse(row);
          check(record(event) && typeof event.type === "string");
          if (event.type === "session") {
            check(
              typeof event.sessionId === "string" &&
                /^session-[\w-]+$/.test(event.sessionId) &&
                (!state.session || state.session === event.sessionId),
            );
            state.session = event.sessionId;
            checkpoint(job);
          }
          if (event.type === "status" && event.phase === "step_start")
            state.step++;
          if (event.type === "text" && typeof event.text === "string")
            state.output = (state.output + event.text).slice(0, limit);
          if (event.type === "final") {
            check(
              state.session &&
                event.sessionId === state.session &&
                typeof event.text === "string" &&
                event.text.length <= limit,
            );
            complete =
              record(event.reason) && event.reason.kind === "completed";
            state.output = event.text;
          }
        }
      } catch {
        finish(job, "incompatible");
      }
    });
    child.on("close", (code) => {
      if (job.child === child)
        finish(
          job,
          code === 0 && complete
            ? "done"
            : state.session
              ? "failed"
              : "incompatible",
        );
    });
    child.stdin.end(task);
  }
}
