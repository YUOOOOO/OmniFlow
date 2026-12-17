import { useLinks, useDrop } from "./Transfers";
import {
  ArrowUp,
  Bot,
  Copy,
  FilePlus2,
  Folder,
  MessageSquarePlus,
  Paperclip,
  Settings2,
  ShieldCheck,
  Square,
} from "lucide-react";
import { Preview } from "./MarkdownNote";
import { Tool } from "./Workbench";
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
  const links = useLinks();
  const incoming = links.pending.get(id);
  const attachment =
    incoming?.kind === "selection" || incoming?.kind === "file"
      ? incoming
      : undefined;
  const selected = notes.find((n) => n.id === noteId);
  useEffect(() => {
    if (attachment) {
      setNote("");
      setError(false);
    }
  }, [attachment]);
  const running = state?.status === "running";
  const [settings, setSettings] = useState(false);
  const conversation = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = conversation.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [state?.output, state?.prompt]);
  const approved = useRef("");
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
      if (approved.current === "pending" && next.session)
        approved.current = next.session;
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

  const [review, setReview] = useState<{
    path: string;
    prompt: string;
    role: string;
    noteId: string;
    noteText: string;
    attachment?: typeof attachment;
    resume: boolean;
  }>();
  async function send(confirmed = false) {
    if (!running) {
      if (busy || locked || !state || !prompt.trim() || (noteId && !selected))
        return;
      if (noteId && attachment) {
        setError(true);
        return;
      }
      const noteText = selected?.text ?? "";
      if (
        !confirmed &&
        (!resume ||
          !approved.current ||
          approved.current !== state.session ||
          noteId ||
          attachment)
      ) {
        setReview({ path, prompt, role, noteId, noteText, resume, attachment });
        return;
      }
      if (
        confirmed &&
        (!review ||
          review.attachment !== attachment ||
          review.noteText !== noteText ||
          review.noteId !== noteId ||
          review.path !== path ||
          review.role !== role ||
          review.prompt !== prompt ||
          review.resume !== resume)
      ) {
        setReview(undefined);
        setError(true);
        return;
      }
    }
    setReview(undefined);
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
            attachment,
          };
      const result = await window.workspace.dsh(request);
      if (!result.ok) return setError(true);
      setState(result.value);
      if (!running && result.value.status === "running") {
        approved.current = result.value.session || "pending";
        if (attachment) links.clear(id);
        setNote("");
        setPrompt("");
        setSettings(false);
        setResume(true);
      }
    } finally {
      setBusy(false);
    }
  }
  const disabled = running || busy || locked || !state || !!review;
  const drop = useDrop(id, "selection", disabled || !!noteId || !!attachment);
  const turns = [
    ...(state?.previous ?? []),
    { prompt: state?.prompt, answer: state?.output },
  ];
  const empty = !state?.prompt && !state?.output;
  return (
    <section className="workbench dsh-view" {...drop}>
      <div className="bar">
        <MessageSquarePlus />
        <small>{id.slice(0, 6)}</small>
        <select
          className="grow"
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
              {zh ? "继续会话" : "Resume"} · {state?.session.slice(-8)}
            </option>
          )}
        </select>
        <small className="access">
          <ShieldCheck />
          {zh ? "只读" : "Read only"}
        </small>
        <Tool
          icon={Settings2}
          label={zh ? "目录与角色" : "Folder and role"}
          onClick={() => setSettings(!settings)}
          aria-pressed={settings}
        />
      </div>
      {settings && (
        <div className="bar config">
          <Folder />
          <input
            className="field grow"
            disabled={disabled || resume}
            placeholder={zh ? "工作区相对目录" : "Workspace subdirectory"}
            value={path}
            onChange={(e) => setPath(e.target.value)}
          />
          <input
            className="field grow"
            disabled={disabled || resume}
            maxLength={200}
            placeholder={zh ? "角色，例如代码审阅者" : "Role, e.g. reviewer"}
            value={role}
            onChange={(e) => setRole(e.target.value)}
          />
        </div>
      )}
      <div className="scroll conversation" ref={conversation}>
        {empty ? (
          <div className="welcome">
            <Bot />
            <b>
              {zh ? "想在工作区里做什么？" : "What would you like to explore?"}
            </b>
            <div className="suggestions">
              {(zh
                ? ["梳理项目结构", "审阅最近改动", "总结所选笔记"]
                : ["Explore project", "Review changes", "Summarize note"]
              ).map((label) => (
                <button
                  key={label}
                  disabled={disabled}
                  onClick={() => setPrompt(label)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map(({ prompt: question, answer }, index) => (
            <article key={index}>
              {question && <div className="question">{question}</div>}
              {answer && (
                <>
                  <div className="entry">
                    <Bot />
                    <b
                      className="grow"
                      draggable={!locked && !running}
                      title={zh ? "拖到笔记" : "Drag to a note"}
                      onDragStart={(e) =>
                        links.drag(e, {
                          kind: "answer",
                          source: id,
                          text: answer,
                        })
                      }
                    >
                      DeepSeek
                    </b>
                    <select
                      className="send-to"
                      aria-label={zh ? "插入笔记" : "Insert into note"}
                      disabled={locked || running}
                      value=""
                      onChange={(e) =>
                        setError(
                          !links.offer(e.target.value, {
                            kind: "answer",
                            source: id,
                            text: answer,
                          }),
                        )
                      }
                    >
                      <option disabled value="">
                        {zh ? "插入笔记" : "Insert into note"}
                      </option>
                      {links.targets
                        .filter((t) => t.app?.type === "notes")
                        .map((t) => (
                          <option
                            key={t.id}
                            value={t.id}
                            disabled={links.pending.has(t.id)}
                          >
                            {t.text.slice(0, 22)} · {t.id.slice(0, 6)}
                          </option>
                        ))}
                    </select>
                    <Tool
                      icon={Copy}
                      label={zh ? "复制回答" : "Copy answer"}
                      onClick={() =>
                        void navigator.clipboard
                          .writeText(answer)
                          .catch(() => setError(true))
                      }
                    />
                    <Tool
                      icon={FilePlus2}
                      label={zh ? "写入新笔记" : "Create note from result"}
                      disabled={
                        locked || (running && index === turns.length - 1)
                      }
                      onClick={() => setError(!spawn("notes", answer))}
                    />
                  </div>
                  <Preview text={answer} />
                </>
              )}
            </article>
          ))
        )}
        {error && (
          <div role="alert">
            {zh
              ? "请核对目录和授权。若来源已修改，请移除后重新附加。"
              : "Check folder and permissions. Reattach changed references."}
          </div>
        )}
      </div>
      {review ? (
        <div
          className="composer permission"
          role="group"
          aria-label={zh ? "发送确认" : "Review task"}
        >
          <b>
            {zh
              ? "允许本会话只读访问并发送给已配置的模型？"
              : "Allow read-only access and send to the configured model for this session?"}
          </b>
          <div className="cut" title={review.path}>
            {review.path || (zh ? "工作区根目录" : "Workspace root")}
            {attachment &&
              " · " +
                (attachment.kind === "file"
                  ? attachment.path
                  : zh
                    ? "笔记选段"
                    : "Note excerpt") +
                " · " +
                attachment.text.slice(0, 60)}
            {review.noteId &&
              " · " +
                (zh ? "附加笔记全文 " : "Entire note ") +
                review.noteText.slice(0, 60)}
          </div>
          <div className="entry">
            <button onClick={() => setReview(undefined)}>
              {zh ? "取消" : "Cancel"}
            </button>
            <button
              className="primary"
              disabled={locked || busy}
              onClick={() => void send(true)}
            >
              {zh ? "允许并发送" : "Allow and send"}
            </button>
          </div>
        </div>
      ) : (
        <div className="composer">
          {attachment && (
            <div className="transfer-bar">
              <span title={attachment.text.slice(0, 250)}>
                {attachment.kind === "file"
                  ? attachment.path
                  : zh
                    ? "笔记选段"
                    : "Note excerpt"}{" "}
                · {attachment.text.length} · {attachment.text.slice(0, 36)}
              </span>
              <button
                onClick={() => {
                  links.clear(id);
                  setError(false);
                }}
              >
                {zh ? "移除" : "Remove"}
              </button>
            </div>
          )}
          <textarea
            disabled={disabled}
            rows={2}
            maxLength={32000}
            placeholder={
              zh
                ? "输入任务，Enter 发送，Shift + Enter 换行"
                : "Enter to send, Shift + Enter for newline"
            }
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.nativeEvent.isComposing &&
                !e.shiftKey
              ) {
                e.preventDefault();
                if (prompt.trim() && !disabled) void send();
              }
            }}
          />
          <div className="entry">
            <button
              className="cut"
              onClick={() => setSettings(!settings)}
              title={path}
            >
              <Folder />
              <span className="cut">
                {path || (zh ? "工作区" : "Workspace")}
              </span>
            </button>
            <Paperclip />
            <select
              className="grow"
              disabled={disabled}
              aria-label={zh ? "授权笔记" : "Authorized note"}
              value={noteId}
              onChange={(e) => {
                if (e.target.value && attachment) links.clear(id);
                setNote(e.target.value);
              }}
            >
              <option value="">{zh ? "附加笔记" : "Attach note"}</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.text.slice(0, 50) || n.id.slice(0, 8)}
                </option>
              ))}
            </select>
            <small
              role="status"
              title={state ? labels[state.status][zh ? 0 : 1] : ""}
            >
              {state ? labels[state.status][zh ? 0 : 1] : "…"}
              {running && state.step > 0 ? " · " + state.step : ""}
            </small>
            <Tool
              className="primary"
              icon={running ? Square : ArrowUp}
              label={running ? (zh ? "停止" : "Stop") : zh ? "发送" : "Send"}
              disabled={
                busy ||
                (!running &&
                  (disabled || !prompt.trim() || (!!noteId && !selected)))
              }
              onClick={() => void send()}
            />
          </div>
        </div>
      )}
    </section>
  );
}
