import { useDrop, useLinks } from "./Transfers";
import { useEffect, useState, useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  FileCode2,
  FolderGit2,
  GitBranch,
  GitCommitHorizontal,
  History,
  Minus,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import type { GitAction, GitState } from "../workspace";
import type { AppViewProps } from "./appViews";
import { usePreferences } from "./preferences";
import { Tool } from "./Workbench";
import { DiffRows } from "./DiffRows";
function Patch({ diff }: { diff: string }) {
  let before = 0,
    after = 0;
  const lines = diff.split("\n").map((line) => {
    const hunk = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
    if (hunk) {
      before = Number(hunk[1]);
      after = Number(hunk[2]);
    }
    const meta = hunk || !/^[ +-]/.test(line) || /^(--- |\+\+\+ )/.test(line);
    const add = !meta && line.startsWith("+");
    const del = !meta && line.startsWith("-");
    return {
      line,
      type: meta ? "meta" : add ? "added" : del ? "deleted" : "",
      left: meta || add ? "" : before++,
      right: meta || del ? "" : after++,
    };
  });
  return (
    <div className="patch scroll" data-review-scroll>
      <DiffRows
        count={lines.length}
        wrap
        columns={80}
        renderRow={(i) => {
          const row = lines[i];
          return (
            <div className={row.type}>
              <span>{row.left}</span>
              <span>{row.right}</span>
              <code>{row.line}</code>
            </div>
          );
        }}
      />
    </div>
  );
}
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
  const [tab, setTab] = useState(0);
  const [detail, setDetail] = useState("");
  const [branch, setBranch] = useState("");
  const pending = useRef(false);
  async function run(action: GitAction, value = "", dir = path) {
    if (pending.current || locked) return;
    pending.current = true;
    setBusy(true);
    setFailed(false);
    try {
      if (!(await flush())) return setFailed(true);
      const result = await window.workspace.git({
        workspaceId,
        canvasId,
        id,
        path: dir,
        action,
        value,
      });
      if (!result.ok) return setFailed(true);
      if (dir !== text) commit(dir, true);
      setState((old) => ({
        ...result.value,
        history: action === "show" ? old?.history : result.value.history,
      }));
      setDetail(["show", "diff", "cached"].includes(action) ? value : "");
      if (action === "commit") setMessage("");
      if (action === "createBranch") setBranch("");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    setPath(text);
    if (!locked) void run("status", "", text);
  }, [text, locked, id, workspaceId, canvasId]);
  const blocked = busy || locked;
  const links = useLinks();
  const incoming = links.pending.get(id);
  const drop = useDrop(id, "directory", blocked || !!incoming);
  const changes = state?.changes ?? [];
  const staged = changes.filter((c) => !" ?".includes(c.status[0]));
  const work = changes.filter((c) => c.status[1] !== " ");
  function group(files: typeof changes, cached: boolean) {
    if (!files.length) return null;
    return (
      <details open>
        <summary>
          <ChevronDown />
          {cached ? (zh ? "已暂存" : "Staged") : zh ? "工作区更改" : "Changes"}
          <small>{files.length}</small>
        </summary>
        {files.map(({ status, path: file }) => (
          <div className="entry" key={file}>
            <button
              disabled={blocked}
              className="grow"
              title={file}
              onClick={() => void run(cached ? "cached" : "diff", file)}
            >
              <FileCode2 />
              <span className="cut">{file.split("/").pop()}</span>
              <small className="cut">
                {file.slice(0, file.lastIndexOf("/") + 1)}
              </small>
            </button>
            <code className="change">{status[cached ? 0 : 1]}</code>
            <Tool
              label={
                cached ? (zh ? "取消暂存" : "Unstage") : zh ? "暂存" : "Stage"
              }
              icon={cached ? Minus : Plus}
              disabled={blocked}
              onClick={() => void run(cached ? "unstage" : "stage", file)}
            />
          </div>
        ))}
      </details>
    );
  }
  return (
    <section className="workbench git-view" {...drop}>
      {incoming?.kind === "directory" && (
        <div className="transfer-bar">
          <span title={incoming.path}>{incoming.path}</span>
          <button onClick={() => links.clear(id)}>
            {zh ? "取消" : "Cancel"}
          </button>
          <button
            disabled={blocked}
            onClick={() => {
              setTab(0);
              setMessage("");
              void run("status", "", incoming.path);
              links.clear(id);
            }}
          >
            {zh ? "打开仓库" : "Open repository"}
          </button>
        </div>
      )}
      <form
        className="bar"
        onSubmit={(e) => {
          e.preventDefault();
          setTab(0);
          void run("status");
        }}
      >
        <FolderGit2 />
        <input
          className="grow"
          disabled={blocked}
          value={path}
          onChange={(e) => {
            setPath(e.target.value);
            setState(undefined);
            setDetail("");
          }}
          placeholder={zh ? "工作区内仓库路径" : "Repository path"}
        />
        {state && (
          <button
            type="button"
            onClick={() => {
              setTab(1);
              setDetail("");
            }}
          >
            <GitBranch />
            <span className="cut">{state.branch || "HEAD"}</span>
          </button>
        )}
        <Tool
          icon={ArrowDown}
          label={zh ? "拉取" : "Pull"}
          disabled={!state || blocked}
          onClick={() => void run("pull")}
        />
        <Tool
          icon={ArrowUp}
          label={zh ? "推送" : "Push"}
          disabled={!state || blocked}
          onClick={() => void run("push")}
        />
        <Tool
          type="submit"
          icon={RefreshCw}
          className={busy ? "spin" : ""}
          label={zh ? "刷新" : "Refresh"}
          disabled={blocked}
        />
      </form>
      {failed && (
        <div role="alert">
          {state
            ? zh
              ? "Git 操作失败，请刷新并检查分支与远端。"
              : "Git failed. Check branch and remote."
            : zh
              ? "输入工作区内的 Git 仓库目录，或从文件管理器打开。"
              : "Enter a repository path or open it from Files."}
        </div>
      )}
      {state && (
        <>
          <div className="bar tabs">
            {(zh
              ? ["变更", "分支", "历史"]
              : ["Changes", "Branches", "History"]
            ).map((label, i) => (
              <button
                key={label}
                disabled={blocked}
                aria-pressed={tab === i}
                onClick={() => {
                  setTab(i);
                  setDetail("");
                  if (i === 2) void run("history");
                }}
              >
                {i === 2 && <History />}
                {label}
                {!i && <small>{changes.length}</small>}
              </button>
            ))}
          </div>
          {detail ? (
            <>
              <div className="bar">
                <b className="grow cut">{detail}</b>
                <Tool
                  icon={X}
                  label={zh ? "关闭差异" : "Close diff"}
                  onClick={() => setDetail("")}
                />
              </div>
              <Patch
                diff={state.diff || (zh ? "无文本差异" : "No text diff")}
              />
            </>
          ) : tab === 0 ? (
            <>
              <div className="scroll">
                {group(staged, true)}
                {group(work, false)}
                {!changes.length && (
                  <div className="empty">
                    <Check />
                    {zh ? "工作区干净" : "Working tree clean"}
                  </div>
                )}
              </div>
              <form
                className="bar bottom"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run("commit", message);
                }}
              >
                <input
                  className="grow field"
                  value={message}
                  disabled={blocked}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={zh ? "提交说明" : "Commit message"}
                />
                <button
                  className="primary"
                  disabled={blocked || !staged.length || !message.trim()}
                >
                  <Check />
                  {zh ? "提交" : "Commit"} {staged.length}
                </button>
              </form>
            </>
          ) : tab === 1 ? (
            <>
              <form
                className="bar"
                onSubmit={(e) => {
                  e.preventDefault();
                  void run("createBranch", branch);
                }}
              >
                <input
                  className="grow field"
                  placeholder={zh ? "新分支名称" : "New branch name"}
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                />
                <button disabled={!branch.trim() || blocked}>
                  <Plus />
                  {zh ? "新建并切换" : "Create and switch"}
                </button>
              </form>
              <div className="scroll">
                {state.branches.map((name) => (
                  <button
                    className="full"
                    key={name}
                    disabled={blocked || name === state.branch}
                    onClick={() => void run("switch", name)}
                  >
                    <GitBranch />
                    {name}
                    {name === state.branch && <Check />}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="scroll">
              {state.history?.map((item) => (
                <button
                  key={item.hash}
                  className="full"
                  disabled={blocked}
                  title={item.author + " · " + item.date}
                  onClick={() => void run("show", item.hash)}
                >
                  <GitCommitHorizontal />
                  <code>{item.hash.slice(0, 7)}</code>
                  <span className="grow cut">{item.subject}</span>
                  <small>{item.author}</small>
                </button>
              ))}
              {!busy && !state.history?.length && (
                <div className="empty">{zh ? "暂无提交" : "No commits"}</div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
