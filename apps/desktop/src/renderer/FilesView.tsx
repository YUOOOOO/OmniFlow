import { useEffect, useState } from "react";
import { usePreferences } from "./preferences";
import type { AppViewProps } from "./appViews";
import "./workbench.css";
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
  const { zh } = usePreferences();
  const [entries, setEntries] = useState<{ name: string; folder: boolean }[]>(
    [],
  );
  const [error, setError] = useState(false);
  const [version, refresh] = useState(0);
  const [query, setQuery] = useState("");
  const parts = text.split("/").filter(Boolean);
  useEffect(() => {
    let active = true;
    setError(false);
    setEntries([]);
    setQuery("");
    async function load() {
      if (!(await flush())) {
        if (active) setError(true);
        return;
      }
      const result = await window.workspace.files({
        workspaceId,
        canvasId,
        id,
        path: text,
        open: false,
      });
      if (!active) return;
      if (result.ok) setEntries(result.value);
      else setError(true);
    }
    void load();
    return () => {
      active = false;
    };
  }, [workspaceId, canvasId, id, text, version]);
  return (
    <section className="workbench files-view">
      <div className="row">
        <button
          disabled={locked || !text}
          onClick={() => commit(parts.slice(0, -1).join("/"), true)}
        >
          ↑ {zh ? "上级" : "Up"}
        </button>
        <b className="grow" style={{ overflowWrap: "anywhere" }}>
          {text || (zh ? "工作区" : "Workspace")}
        </b>
        <button onClick={() => refresh(version + 1)}>
          {zh ? "刷新" : "Refresh"}
        </button>
      </div>
      <div className="row">
        <input
          type="search"
          placeholder={zh ? "筛选当前目录" : "Filter this folder"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>
      {error && (
        <span role="alert">
          {zh
            ? "操作失败，请检查路径或应用启用状态"
            : "Check path and enabled apps"}
        </span>
      )}
      <div className="list">
        {entries
          .filter((e) => e.name.toLowerCase().includes(query.toLowerCase()))
          .map(({ folder, name }) => (
            <div key={name} className="row">
              <button
                className="grow"
                disabled={locked}
                onClick={async () => {
                  const path = [...parts, name].join("/");
                  if (folder) return commit(path, true);
                  if (
                    window.confirm(
                      (zh
                        ? "使用系统默认应用打开文件？ "
                        : "Open with system application? ") + path,
                    )
                  )
                    setError(
                      !(
                        await window.workspace.files({
                          workspaceId,
                          canvasId,
                          id,
                          path,
                          open: true,
                        })
                      ).ok,
                    );
                }}
              >
                {folder ? "▸ " : "· "}
                {name}
              </button>
            </div>
          ))}
      </div>
      <div className="row">
        {zh ? "当前目录打开为" : "Open folder in"}
        {(["terminal", "git"] as const).map((type) => (
          <button
            className="primary"
            disabled={locked}
            key={type}
            onClick={() => setError(!spawn(type, text))}
          >
            {type === "git" ? "Git" : zh ? "终端" : "Terminal"}
          </button>
        ))}
      </div>
    </section>
  );
}
