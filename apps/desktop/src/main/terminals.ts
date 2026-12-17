import type { IPty } from "node-pty";
import { join } from "node:path";
import { check, identifier, record } from "./validation";
import type {
  TerminalTarget,
  TerminalEvent,
  TerminalState,
  DocumentState,
} from "../workspace";
import { layerState } from "@omniflow/core";

type Session = TerminalState & {
  pty: IPty;
  target: TerminalTarget;
  locked: boolean;
};
function key(target: TerminalTarget) {
  return [target.workspaceId, target.canvasId, target.id].join(":");
}
const idle = { running: false, output: "", offset: 0 };
const limit = 256 * 1024;
export class Terminals {
  private sessions = new Map<string, Session>();
  private active?: DocumentState;
  constructor(
    private publish: (event: TerminalEvent) => void,
    private root: (target: TerminalTarget, directory?: unknown) => string,
  ) {}
  sync(document: DocumentState) {
    this.active = document;
    const nodes = document.history.current.nodes;
    const { locked } = layerState(nodes);
    for (const [id, session] of this.sessions) {
      const target = session.target;
      if (
        target.workspaceId !== document.workspaceId ||
        target.canvasId !== document.canvasId
      )
        continue;
      const node = nodes.find((n) => n.id === target.id);
      if (node?.app?.type !== "terminal" || node.app.version !== 1)
        this.remove(id);
      else session.locked = locked.has(node.id);
    }
  }
  private remove(id: string) {
    const session = this.sessions.get(id);
    this.sessions.delete(id);
    if (session?.running) {
      try {
        session.pty.kill();
      } catch {
        console.error("terminal:stop", "process");
      }
    }
  }
  private enabled = true;
  setEnabled(value: unknown) {
    check(typeof value === "boolean");
    this.enabled = value;
    if (!value) this.dispose();
    return value;
  }
  dispose() {
    for (const id of this.sessions.keys()) this.remove(id);
  }
  async request(input: unknown): Promise<TerminalState> {
    check(
      record(input) &&
        identifier(input.id) &&
        identifier(input.canvasId) &&
        identifier(input.workspaceId),
    );
    const target = {
      workspaceId: input.workspaceId,
      canvasId: input.canvasId,
      id: input.id,
    };
    const id = key(target);
    const doc = this.active;
    check(
      doc &&
        doc.workspaceId === target.workspaceId &&
        doc.canvasId === target.canvasId,
      "conflict",
    );
    check(this.enabled);
    const session = this.sessions.get(id);
    if (input.action === "attach")
      return session
        ? {
            running: session.running,
            output: session.output,
            offset: session.offset,
          }
        : idle;
    if (input.action === "start") {
      const { spawn } = await import("node-pty");
      check(
        this.enabled && this.active === doc && !this.sessions.get(id)?.running,
        "conflict",
      );
      check(!layerState(doc.history.current.nodes).locked.has(target.id));
      const cwd = this.root(target, input.directory);
      const windows = process.platform === "win32";
      const shell = windows
        ? join(
            process.env.SystemRoot ?? "C:/Windows",
            "System32",
            "WindowsPowerShell",
            "v1.0",
            "powershell.exe",
          )
        : "/bin/sh";
      const pty = spawn(shell, windows ? ["-NoLogo", "-NoProfile"] : [], {
        cwd,
        cols: 80,
        rows: 24,
        name: "xterm-256color",
      });
      const next: Session = {
        target,
        pty,
        running: true,
        output: "",
        offset: 0,
        locked: false,
      };
      this.sessions.set(id, next);
      const send = (output: string) => {
        if (this.sessions.get(id) !== next) return;
        next.output = (next.output + output).slice(-limit);
        next.offset += output.length;
        if (
          this.active?.workspaceId === target.workspaceId &&
          this.active.canvasId === target.canvasId
        )
          this.publish({
            ...target,
            running: next.running,
            output,
            offset: next.offset,
          });
      };
      pty.onData(send);
      pty.onExit(() => {
        next.running = false;
        send("");
      });
      return { ...idle, running: true };
    }
    check(session && !session.locked);
    if (input.action === "stop") {
      this.remove(id);
      return idle;
    }
    check(session.running);
    if (input.action === "write") {
      check(typeof input.data === "string" && input.data.length <= 65536);
      session.pty.write(input.data);
    } else {
      check(
        input.action === "resize" &&
          typeof input.cols === "number" &&
          Number.isInteger(input.cols) &&
          input.cols >= 2 &&
          input.cols <= 500 &&
          typeof input.rows === "number" &&
          Number.isInteger(input.rows) &&
          input.rows >= 1 &&
          input.rows <= 300,
      );
      session.pty.resize(input.cols, input.rows);
    }
    return { running: true, output: "", offset: session.offset };
  }
}
