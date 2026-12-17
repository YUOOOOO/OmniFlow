import { useEffect, useState } from "react";
import type { GitAction, GitState } from "../workspace";
import type { AppViewProps } from "./appViews";
import { usePreferences } from "./preferences";
import "./workbench.css";
export default function GitView({
  workspaceId,
  canvasId,
  id,
  text,
  commit,
  locked,
  flush,
}: AppViewProps) {
  const { zh } = usePreferences();
  const [path, setPath] = useState(text);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<GitState>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (path !== text) {
      setPath(text);
      setState(undefined);
    }
  }, [text]);
  async function run(action: GitAction, value = "") {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      if (!(await flush())) return setFailed(true);
      const result = await window.workspace.git({
        workspaceId,
        canvasId,
        id,
        path,
        action,
        value,
      });
      if (!result.ok) return setFailed(true);
      if (path !== text) commit(path, true);
      setState(result.value);
      if (action === "commit") setMessage("");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="workbench git-view">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          void run("status");
        }}
      >
        <input
          disabled={busy || locked}
          placeholder={
            zh
              ? "工作区内仓库路径，例如 project"
              : "Workspace repository, e.g. project"
          }
          value={path}
          onChange={(e) => {
            setPath(e.target.value);
            setState(undefined);
          }}
        />
        <button disabled={busy || locked} className="primary">
          {busy ? "…" : zh ? "刷新" : "Refresh"}
        </button>
      </form>
      {failed && (
        <span role="alert">
          {zh
            ? "Git 操作失败，请检查仓库路径、分支和远程配置。"
            : "Git failed. Check repository, branch and remote."}
        </span>
      )}
      {state && (
        <>
          <div className="row">
            <select
              aria-label={zh ? "分支" : "Branch"}
              disabled={busy || locked}
              value={state.branch}
              onChange={(e) => void run("switch", e.target.value)}
            >
              {!state.branches.includes(state.branch) && (
                <option value={state.branch}>{state.branch || "HEAD"}</option>
              )}
              {state.branches.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </select>
            <button disabled={busy || locked} onClick={() => void run("pull")}>
              {zh ? "拉取" : "Pull"}
            </button>
            <button disabled={busy || locked} onClick={() => void run("push")}>
              {zh ? "推送" : "Push"}
            </button>
          </div>
          <div className="list">
            {!state.changes.length &&
              (zh ? "工作区干净" : "Working tree clean")}
            {state.changes.map(({ status, path: file }) => {
              const staged = !" ?".includes(status[0]);
              return (
                <div className="row" key={file}>
                  <code>{status}</code>
                  <button
                    className="grow"
                    disabled={busy || locked}
                    onClick={() => void run(staged ? "cached" : "diff", file)}
                  >
                    {file}
                  </button>
                  {staged && (
                    <button
                      disabled={busy || locked}
                      onClick={() => void run("unstage", file)}
                    >
                      {zh ? "取消暂存" : "Unstage"}
                    </button>
                  )}
                  {status[1] !== " " && (
                    <button
                      disabled={busy || locked}
                      onClick={() => void run("stage", file)}
                    >
                      {zh ? "暂存" : "Stage"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          {state.diff && <pre>{state.diff}</pre>}
          <div className="row">
            <input
              placeholder={zh ? "提交说明" : "Commit message"}
              value={message}
              disabled={busy || locked}
              onChange={(e) => setMessage(e.target.value)}
            />
            <button
              className="primary"
              disabled={
                busy ||
                locked ||
                !message.trim() ||
                !state.changes.some((c) => !" ?".includes(c.status[0]))
              }
              onClick={() => void run("commit", message)}
            >
              {zh ? "提交已暂存" : "Commit staged"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
