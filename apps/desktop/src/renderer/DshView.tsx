import { useEffect, useRef, useState } from "react";
import type { DshState, DshRequest } from "../workspace";
import type { AppViewProps } from "./appViews";
import { usePreferences } from "./preferences";
import "./workbench.css";
const labels = {
  idle: ["准备就绪", "Ready"],
  running: ["执行中", "Running"],
  done: ["已完成", "Completed"],
  stopped: ["已停止", "Stopped"],
  missing: [
    "未找到 DSH 或 Node，请检查本机安装路径。",
    "DSH or Node missing. Check installation paths.",
  ],
  incompatible: [
    "启动或协议失败，请检查 DSH 版本、Node 与模型配置。",
    "Startup or protocol failed. Check DSH, Node and model configuration.",
  ],
  failed: [
    "任务失败，请检查模型配置及会话。",
    "Task failed. Check model and session.",
  ],
  interrupted: [
    "上次任务中断，请确认后继续。",
    "Previous task interrupted. Confirm before continuing.",
  ],
};
export default function DshView({
  workspaceId,
  canvasId,
  id,
  locked,
  flush,
  notes,
  spawn,
}: AppViewProps) {
  const { zh } = usePreferences();
  const [state, setState] = useState<DshState>();
  const [path, setPath] = useState("");
  const [role, setRole] = useState("");
  const [noteId, setNote] = useState("");
  const [prompt, setPrompt] = useState("");
  const [resume, setResume] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = { workspaceId, canvasId, id };
  const selected = notes.find((n) => n.id === noteId);
  const running = state?.status === "running";
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    let timer: number;
    async function read(first: boolean) {
      if (first && !(await flush())) {
        if (current === generation.current) setError(true);
        return;
      }
      const result = await window.workspace.dsh({ ...target, action: "state" });
      if (current !== generation.current) return;
      if (!result.ok) {
        setError(true);
        timer = window.setTimeout(() => void read(first), 1500);
        return;
      }
      setError(false);
      const next = result.value;
      setState(next);
      if (next.status !== "running" && !next.session) setResume(false);
      if (first) {
        setRole(next.role);
        setPath(next.path);
        setResume(!!next.session);
      }
      if (next.status === "running")
        timer = window.setTimeout(() => void read(false), 500);
    }
    void read(!state);
    return () => {
      generation.current++;
      window.clearTimeout(timer);
    };
  }, [workspaceId, canvasId, id, running]);
  async function send() {
    if (
      !running &&
      !window.confirm(
        zh
          ? "允许 DSH 在目录「" +
              (path || "工作区根目录") +
              "」执行只读任务并发送给已配置的模型？\n附加笔记：" +
              (selected?.text.slice(0, 60) || "无")
          : "Allow a read-only DSH task in " +
              (path || "workspace root") +
              " using the configured model?\nNote: " +
              (selected?.text.slice(0, 60) || "None"),
      )
    )
      return;
    setBusy(true);
    setError(false);
    try {
      if (!running && !(await flush())) return setError(true);
      const request: DshRequest = running
        ? { ...target, action: "stop" }
        : {
            ...target,
            action: "start",
            role,
            path,
            prompt,
            resume,
            noteId,
            noteText: selected?.text ?? "",
          };
      const result = await window.workspace.dsh(request);
      if (!result.ok) return setError(true);
      setState(result.value);
      if (!running && result.value.status === "running") {
        setNote("");
        setResume(true);
      }
    } finally {
      setBusy(false);
    }
  }
  const disabled = running || busy || locked || !state;
  return (
    <section className="workbench dsh-view">
      <div className="row">
        <select
          disabled={disabled}
          value={resume ? "resume" : "new"}
          aria-label={zh ? "会话" : "Session"}
          onChange={(e) => {
            const reuse = e.target.value === "resume";
            setResume(reuse);
            if (reuse && state) {
              setRole(state.role);
              setPath(state.path);
            }
          }}
        >
          <option value="new">{zh ? "新会话" : "New session"}</option>
          {(state?.session || resume) && (
            <option value="resume">
              {zh ? "继续会话" : "Resume"} {state?.session.slice(-8)}
            </option>
          )}
        </select>
        <input
          disabled={disabled || resume}
          placeholder={zh ? "工作区相对目录" : "Workspace subdirectory"}
          value={path}
          onChange={(e) => setPath(e.target.value)}
        />
        <input
          disabled={disabled || resume}
          maxLength={200}
          placeholder={zh ? "角色，例如代码审阅者" : "Role, e.g. reviewer"}
          value={role}
          onChange={(e) => setRole(e.target.value)}
        />
      </div>
      <div className="row">
        <select
          className="grow"
          disabled={disabled}
          aria-label={zh ? "授权笔记" : "Authorized note"}
          value={noteId}
          onChange={(e) => setNote(e.target.value)}
        >
          <option value="">{zh ? "不附加笔记" : "No note attached"}</option>
          {notes.map((n) => (
            <option key={n.id} value={n.id}>
              {n.text.slice(0, 50) || n.id.slice(-8)}
            </option>
          ))}
        </select>
        <span role="status">
          {state ? labels[state.status][zh ? 0 : 1] : "…"}{" "}
          {running && state.step > 0 ? state.step : ""}
        </span>
      </div>
      {error && (
        <div role="alert">
          {zh
            ? "请检查目录、笔记授权及应用状态。"
            : "Check directory, note access and app status."}
        </div>
      )}
      <pre className="list">{state?.output}</pre>
      <textarea
        disabled={disabled}
        rows={3}
        maxLength={32000}
        style={{ flex: "none" }}
        placeholder={
          zh
            ? "输入只读任务，使用本机 DeepSeek Harness"
            : "Read-only task for local DeepSeek Harness"
        }
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />
      <div className="row">
        <button
          className="primary"
          disabled={
            busy ||
            (!running &&
              (disabled || !prompt.trim() || (!!noteId && !selected)))
          }
          onClick={() => void send()}
        >
          {running ? (zh ? "停止" : "Stop") : zh ? "发送" : "Send"}
        </button>
        <button
          disabled={locked || state?.status !== "done" || !state.output}
          onClick={() => setError(!spawn("notes", state!.output))}
        >
          {zh ? "写入新笔记" : "Create note from result"}
        </button>
      </div>
    </section>
  );
}
