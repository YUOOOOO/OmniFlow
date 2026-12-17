import { Destination, useLinks } from "./Transfers";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ExternalLink,
  File,
  FileCode2,
  FileText,
  Folder,
  FolderOpen,
  GitBranch,
  RefreshCw,
  Search,
  SquareTerminal,
  X,
} from "lucide-react";
import type { AppViewProps } from "./appViews";
import { usePreferences } from "./preferences";
import { isNavKey, resolveTreeNavAction, type NavRow } from "./treeKeyboardNav";
import { Tool } from "./Workbench";
type Entry = { name: string; folder: boolean };
export default function FilesView({
  workspaceId,
  canvasId,
  id,
  text,
  commit,
  locked,
  flush,
  spawn,
}: AppViewProps) {
  const links = useLinks();
  const { zh } = usePreferences();
  const [dirs, setDirs] = useState<Record<string, Entry[]>>({});
  const [expanded, setExpanded] = useState(new Set<string>());
  const [active, select] = useState(text);
  const [query, setQuery] = useState("");
  const [version, refresh] = useState(0);
  const [error, setError] = useState(false);
  const [preview, setPreview] = useState<{
    path: string;
    size: number;
    text: string | null;
  }>();
  const tree = useRef<HTMLDivElement>(null);
  const revision = useRef(0);
  const target = { workspaceId, canvasId, id };
  async function load(path: string) {
    const current = revision.current;
    if (!(await flush())) {
      setError(true);
      return;
    }
    const res = await window.workspace.files({ ...target, path, open: false });
    if (current !== revision.current) return;
    if (!res.ok) {
      setError(true);
      return;
    }
    setDirs((old) => ({ ...old, [path]: res.value }));
  }
  useEffect(() => {
    setDirs({});
    setExpanded(new Set());
    select(text);
    setError(false);
    setPreview(undefined);
    setQuery("");
    void load(text);
    return () => {
      revision.current++;
    };
  }, [workspaceId, canvasId, id, text, version]);
  const rows: NavRow[] = [];
  function append(parent: string, depth: number) {
    for (const item of Object.hasOwn(dirs, parent) ? dirs[parent] : []) {
      const path = parent ? parent + "/" + item.name : item.name;
      if (!query || path.toLowerCase().includes(query.toLowerCase()))
        rows.push({
          path,
          depth,
          isDirectory: item.folder,
          parentPath: parent,
        });
      if (item.folder && expanded.has(path)) append(path, depth + 1);
    }
  }
  append(text, 0);
  const row = rows.find((x) => x.path === active);
  const directory = row?.isDirectory ? row.path : (row?.parentPath ?? text);
  async function activate(path: string, move = false) {
    select(path);
    setPreview(undefined);
    setError(false);
    const index = rows.findIndex((x) => x.path === path);
    if (index < 0) return;
    tree.current?.children[index]?.scrollIntoView({ block: "nearest" });
    if (move) return;
    if (rows[index].isDirectory) {
      const next = new Set(expanded);
      if (next.has(path)) next.delete(path);
      else {
        next.add(path);
        void load(path);
      }
      setExpanded(next);
      return;
    }
    const result = await window.workspace.preview({ ...target, path });
    if (result.ok) setPreview({ path, ...result.value });
    else setError(true);
  }
  async function open(path: string) {
    if (
      window.confirm(
        (zh ? "使用系统应用打开？ " : "Open in system app? ") + path,
      )
    )
      setError(
        !(await window.workspace.files({ ...target, path, open: true })).ok,
      );
  }
  return (
    <section className="workbench files-view">
      <div className="bar">
        <Tool
          icon={ArrowUp}
          disabled={!text || locked}
          label={zh ? "上级目录" : "Parent folder"}
          onClick={() => commit(text.split("/").slice(0, -1).join("/"), true)}
        />
        <FolderOpen />
        <b className="cut grow" title={directory}>
          {directory || (zh ? "工作区" : "Workspace")}
        </b>
        <Tool
          icon={ChevronsDownUp}
          label={zh ? "全部折叠" : "Collapse all"}
          onClick={() => {
            setExpanded(new Set());
            select(text);
            setPreview(undefined);
          }}
        />
        <Tool
          icon={RefreshCw}
          label={zh ? "刷新" : "Refresh"}
          onClick={() => refresh(version + 1)}
        />
      </div>
      <div className="bar search">
        <Search />
        <input
          className="grow"
          type="search"
          placeholder={
            zh ? "筛选已展开的文件和目录" : "Filter visible files and folders"
          }
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {error && (
        <div role="alert">
          {zh
            ? "请检查路径、文件权限或应用启用状态"
            : "Check path, permissions and enabled apps"}
        </div>
      )}
      <div
        className="split"
        data-preview={!!preview && preview.path === active}
      >
        <div
          ref={tree}
          className="scroll tree"
          role="tree"
          tabIndex={0}
          onKeyDown={(e) => {
            if (!isNavKey(e.key)) return;
            e.preventDefault();
            e.stopPropagation();
            const action = resolveTreeNavAction(e.key, rows, active, (path) =>
              expanded.has(path),
            );
            if (action) void activate(action.path, action.type === "move");
          }}
        >
          {rows.map(({ path, depth, isDirectory }) => {
            const name = path.split("/").pop()!;
            const opened = expanded.has(path);
            const Icon = isDirectory
              ? opened
                ? FolderOpen
                : Folder
              : /\.(md|txt)$/i.test(name)
                ? FileText
                : /\.(js|tsx?|json|css|py|html)$/i.test(name)
                  ? FileCode2
                  : File;
            return (
              <button
                key={path}
                role="treeitem"
                draggable={
                  !locked &&
                  (isDirectory ||
                    !!(
                      preview?.path === path &&
                      preview.text &&
                      preview.text.length <= 100000
                    ))
                }
                onDragStart={(e) => {
                  if (isDirectory)
                    links.drag(e, { kind: "directory", source: id, path });
                  else if (preview?.text && preview.path === path)
                    links.drag(e, {
                      kind: "file",
                      source: id,
                      path,
                      text: preview.text,
                    });
                }}
                aria-selected={path === active}
                aria-expanded={isDirectory ? opened : undefined}
                aria-level={depth + 1}
                className="full"
                tabIndex={-1}
                title={path}
                style={{ paddingLeft: 10 + depth * 16 }}
                onClick={() => {
                  tree.current?.focus();
                  void activate(path);
                }}
                onDoubleClick={() => {
                  if (locked) return;
                  if (isDirectory) commit(path, true);
                  else void open(path);
                }}
              >
                {isDirectory ? (
                  opened ? (
                    <ChevronDown />
                  ) : (
                    <ChevronRight />
                  )
                ) : (
                  <i />
                )}
                <Icon className={isDirectory ? "folder" : ""} />
                <span className="cut">{name}</span>
              </button>
            );
          })}
          {!rows.length && Object.hasOwn(dirs, text) && (
            <div className="empty">
              {zh ? "没有可显示的文件" : "No files to show"}
            </div>
          )}
        </div>
        {preview && preview.path === active && (
          <div className="preview">
            <div className="bar">
              <b className="grow cut">{active.split("/").pop()}</b>
              <small>{preview.size} B</small>
              <Tool
                icon={ExternalLink}
                label={zh ? "系统打开" : "Open externally"}
                disabled={locked}
                onClick={() => void open(active)}
              />
              <Tool
                icon={X}
                label={zh ? "关闭预览" : "Close preview"}
                onClick={() => {
                  setPreview(undefined);
                  tree.current?.focus();
                }}
              />
            </div>
            {preview.text && !locked && (
              <div className="transfer-bar">
                <span
                  draggable
                  onDragStart={(e) =>
                    links.drag(e, {
                      kind: "file",
                      source: id,
                      path: active,
                      text: preview.text!,
                    })
                  }
                >
                  {zh ? "拖动文本文件" : "Drag text file"}
                </span>
                <Destination
                  value={{
                    kind: "file",
                    source: id,
                    path: active,
                    text: preview.text,
                  }}
                />
              </div>
            )}
            <pre className="scroll">
              {preview.text ??
                (zh
                  ? "二进制或超过 512 KB，请用系统应用打开。"
                  : "Binary or over 512 KB. Open externally.")}
            </pre>
          </div>
        )}
      </div>
      <div className="bar bottom">
        <button
          disabled={locked}
          title={directory}
          onClick={() => setError(!spawn("pair", directory))}
        >
          {zh ? "同时创建" : "Create both"}
        </button>
        <small className="grow cut">
          {rows.length} {zh ? "项" : "items"}
        </small>
        <button
          disabled={locked}
          title={directory}
          onClick={() => setError(!spawn("terminal", directory))}
        >
          <SquareTerminal />
          {zh ? "终端" : "Terminal"}
        </button>
        <button
          disabled={locked}
          title={directory}
          onClick={() => setError(!spawn("git", directory))}
        >
          <GitBranch />
          Git
        </button>
      </div>
    </section>
  );
}
