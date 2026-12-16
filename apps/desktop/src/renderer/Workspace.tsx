import { useEffect, useState } from "react";
import {
  applyTextCommand,
  type TextCommand,
  type TextHistory,
} from "@omniflow/core";
import type {
  Failure,
  Navigation,
  Pattern,
  Session,
  WorkspaceBridge,
} from "../workspace";
import { usePreferences } from "./preferences";
import { Canvas } from "./Canvas";

declare global {
  interface Window {
    workspace: WorkspaceBridge;
  }
}

// Keep a synchronous draft so blur, native close and a pending IPC reply see the same edits.
export class Editor {
  session?: Session;
  searchTarget?: { canvasId: string; nodeId: string };
  private base?: TextHistory;
  private dirty = false;
  private timer?: number;
  private saving?: Promise<boolean>;
  private switching?: Promise<void>;
  busy = false;
  problem?: Failure | "fallback";
  constructor(private render: () => void) {}
  dispose() {
    window.clearTimeout(this.timer);
  }
  private change(history: TextHistory, background: Pattern) {
    if (!this.session || this.busy) return;
    const doc = this.session.document;
    if (doc.history === history && doc.background === background) return;
    this.session = {
      ...this.session,
      document: { ...doc, history, background },
    };
    this.dirty = true;
    this.render();
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void this.flush(), 300);
  }
  dispatch = (command: TextCommand) => {
    if (!this.session || this.busy) return;
    const { history, background } = this.session.document;
    this.base = undefined;
    this.change(applyTextCommand(history, command), background);
  };
  edit = (id: string, text: string, finished: boolean) => {
    if (!this.session || this.busy) return;
    const doc = this.session.document;
    this.base ??= doc.history;
    this.change(
      applyTextCommand(this.base, { type: "edit", id, text }),
      doc.background,
    );
    if (finished) this.base = undefined;
  };
  setPattern = (background: Pattern) => {
    if (this.session) this.change(this.session.document.history, background);
  };
  private async write() {
    try {
      while (this.dirty && this.session) {
        const sent = this.session.document;
        const result = await window.workspace.save(sent);
        if (!result.ok) {
          this.problem = result.error;
          return false;
        }
        const latest = this.session.document;
        this.dirty = latest !== sent;
        this.session = {
          ...this.session,
          document: { ...latest, revision: result.value },
        };
        this.problem = undefined;
      }
      return true;
    } catch {
      this.problem = "storage";
      return false;
    } finally {
      this.render();
    }
  }
  private flush() {
    window.clearTimeout(this.timer);
    return (this.saving ??= this.write().finally(() => {
      this.saving = undefined;
    }));
  }
  private lock() {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    this.busy = true;
    this.render();
  }
  private async switchTo(request: Navigation, nodeId?: string) {
    this.lock();
    try {
      if (!(await this.flush())) return;
      const result = await window.workspace.navigate(request);
      if (!result.ok) {
        this.problem = result.error;
        return;
      }
      this.problem = undefined;
      if (result.value) {
        this.searchTarget = nodeId
          ? { canvasId: result.value.document.canvasId, nodeId }
          : undefined;
        this.session = result.value;
        this.base = undefined;
        if (result.value.fallback) this.problem = "fallback";
      }
    } catch {
      this.problem = "storage";
    } finally {
      this.busy = false;
      this.render();
    }
  }
  navigate = (request: Navigation, nodeId?: string) => {
    if (this.busy) return;
    this.switching = this.switchTo(request, nodeId).finally(() => {
      this.switching = undefined;
    });
  };
  close = async (token: string) => {
    if (this.switching) await this.switching;
    this.lock();
    const saved = await this.flush();
    if (!saved) {
      this.busy = false;
      this.render();
    }
    window.workspace.finishClose(token, saved);
  };
  retry = () => this.flush();
  get unsaved() {
    return this.dirty;
  }
}

export function Workspace() {
  const { preferences, zh } = usePreferences();
  const [, refresh] = useState(0);
  const [editor] = useState(() => new Editor(() => refresh((n) => n + 1)));
  const start = () =>
    editor.navigate({ type: "start", zh, background: preferences.background });
  useEffect(() => {
    const remove = window.workspace.onClose(editor.close);
    start();
    return () => {
      editor.dispose();
      remove();
    };
  }, [editor]);
  const { session, problem } = editor;
  const messages = zh
    ? {
        invalid: "工作区或画布数据无效",
        version: "暂不支持此工作区版本",
        conflict: "文件已更改，已阻止覆盖",
        exists: "此目录已有 .omniflow，请选择打开",
        storage: "无法读写工作区",
        fallback: "上次的工作区不可用，已返回默认工作区",
      }
    : {
        invalid: "Invalid workspace or canvas",
        version: "Unsupported workspace version",
        conflict: "File changed. Overwrite blocked.",
        exists: "This folder contains .omniflow. Choose Open instead.",
        storage: "Unable to read or write workspace",
        fallback: "Last workspace unavailable. Using the default workspace.",
      };
  return (
    <>
      {session && (
        <div className="workspace-view" inert={editor.busy}>
          <Canvas
            key={`${session.document.workspaceId}/${session.document.canvasId}`}
            editor={editor}
            session={session}
          />
        </div>
      )}
      {problem && (
        <div role="alert" className="workspace-alert">
          <span>
            {editor.unsaved && (zh ? "尚未保存 · " : "Unsaved · ")}
            {messages[problem]}
          </span>
          {editor.unsaved || !session ? (
            <button
              disabled={editor.busy}
              onClick={() => (session ? void editor.retry() : start())}
            >
              {zh ? "重试" : "Retry"}
            </button>
          ) : (
            <button
              onClick={() => {
                editor.problem = undefined;
                refresh((n) => n + 1);
              }}
            >
              {zh ? "知道了" : "Dismiss"}
            </button>
          )}
        </div>
      )}
    </>
  );
}
