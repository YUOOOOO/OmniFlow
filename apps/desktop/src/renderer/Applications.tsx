import { useState, useRef, useLayoutEffect } from "react";
import { applications, type Application, type Point } from "@omniflow/core";
import { useNoteSettings, usePreferences } from "./preferences";
import { appEnabled } from "./appViews";
function useCatalog() {
  const { zh, preferences } = usePreferences();
  const [query, setQuery] = useState("");
  const source = zh ? "内置" : "Built-in";
  const items = applications.filter((a) =>
    [a.zh, a.en, source, "OmniFlow"].some((s) =>
      s.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  );
  const search = (
    <input
      type="search"
      className="app-search"
      aria-label={zh ? "搜索应用" : "Search apps"}
      placeholder={zh ? "搜索名称或来源" : "Search name or source"}
      value={query}
      onChange={(e) => setQuery(e.target.value)}
    />
  );
  return {
    items,
    search,
    source,
    zh,
    enabled: (a: Application) => appEnabled(a, preferences),
  };
}
export function AppCenter() {
  const { workspaceLines, setWorkspaceLines } = useNoteSettings();
  const { items, search, source, zh, enabled } = useCatalog();
  const { preferences, update } = usePreferences();
  const [filter, setFilter] = useState("all");
  const matches = filter === "all" || filter === "installed" ? items : [];
  return (
    <div className="app-center">
      <div className="app-tools">
        {search}
        <select
          aria-label={zh ? "筛选应用" : "Filter apps"}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">{zh ? "全部" : "All"}</option>
          <option value="installed">{zh ? "已安装" : "Installed"}</option>
          <option value="available">{zh ? "可安装" : "Available"}</option>
          <option value="updates">{zh ? "有更新" : "Updates"}</option>
        </select>
      </div>
      {!matches.length && <p>{zh ? "没有匹配的应用" : "No matching apps"}</p>}
      {matches.map((app) => (
        <div className="setting-row" key={app.id}>
          <div>
            <b>{zh ? app.zh : app.en}</b>
            <p>{source} · OmniFlow · v1.0</p>
            <p>
              {app.id === "git"
                ? zh
                  ? "权限：工作区内仓库、提交与同步"
                  : "Access: workspace repositories, commits and sync"
                : app.id === "files"
                  ? zh
                    ? "权限：浏览工作区和打开文件"
                    : "Access: browse workspace and open files"
                  : app.id === "browser"
                    ? zh
                      ? "权限：访问网页"
                      : "Access: web pages"
                    : app.id === "dsh"
                      ? zh
                        ? "权限：本机 DSH 只读任务与授权笔记"
                        : "Access: read-only DSH tasks and selected notes"
                      : app.id === "terminal"
                        ? zh
                          ? "权限：启动本机终端，工作区为初始目录"
                          : "Access: local shell starting in this workspace"
                        : zh
                          ? "权限：仅当前节点内容"
                          : "Access: this node only"}
            </p>
            {app.id === "notes" && (
              <div className="note-defaults">
                <label>
                  <input
                    type="checkbox"
                    checked={preferences.noteLines}
                    onChange={(e) => update({ noteLines: e.target.checked })}
                  />
                  {zh ? "全局显示横线" : "Show ruled lines globally"}
                </label>
                <label>
                  {zh ? "当前工作区" : "This workspace"}
                  <select
                    value={String(workspaceLines ?? "inherit")}
                    onChange={(e) =>
                      setWorkspaceLines(
                        e.target.value === "inherit"
                          ? null
                          : e.target.value === "true",
                      )
                    }
                  >
                    <option value="inherit">
                      {zh ? "跟随全局" : "Use global setting"}
                    </option>
                    <option value="true">
                      {zh ? "显示横线" : "Show lines"}
                    </option>
                    <option value="false">
                      {zh ? "隐藏横线" : "Hide lines"}
                    </option>
                  </select>
                </label>
              </div>
            )}
          </div>
          {app.window ? (
            <button
              role="switch"
              aria-label={zh ? "启用" + app.zh : "Enable " + app.en}
              aria-checked={enabled(app)}
              onClick={async () => {
                const next = !enabled(app);
                if (app.id === "terminal") {
                  if (
                    !next &&
                    !window.confirm(
                      zh
                        ? "停用终端将结束所有工作区中的终端会话。继续吗？"
                        : "Disable Terminal and end sessions across all workspaces?",
                    )
                  )
                    return;
                  const result = await window.workspace.terminalEnabled(next);
                  if (!result.ok) {
                    window.alert(
                      zh ? "终端状态更新失败" : "Could not update Terminal",
                    );
                    return;
                  }
                  update({ terminalEnabled: next });
                } else if (app.id === "git") update({ gitEnabled: next });
                else if (app.id === "files") update({ filesEnabled: next });
                else if (app.id === "browser") update({ browserEnabled: next });
                else if (app.id === "dsh") {
                  if (
                    !next &&
                    !window.confirm(
                      zh
                        ? "停止所有 DeepSeek Harness 任务？"
                        : "Stop all DeepSeek Harness tasks?",
                    )
                  )
                    return;
                  if ((await window.workspace.dshEnabled(next)).ok)
                    update({ dshEnabled: next });
                } else update({ notesEnabled: next });
              }}
            >
              {enabled(app)
                ? zh
                  ? "已启用"
                  : "Enabled"
                : zh
                  ? "已停用"
                  : "Disabled"}
            </button>
          ) : (
            <span>{zh ? "始终启用" : "Always on"}</span>
          )}
        </div>
      ))}
    </div>
  );
}
export function AppPicker({
  point,
  choose,
  close,
}: {
  point: Point;
  choose: (app: Application) => void;
  close: () => void;
}) {
  const { items, search, zh, enabled } = useCatalog();
  const ref = useRef<HTMLDivElement>(null);
  const matches = items.filter(enabled);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showPopover();
    el.querySelector("input")?.focus();
    return () => el.hidePopover();
  }, []);
  return (
    <div
      className="context-menu app-picker"
      popover="auto"
      ref={ref}
      style={{
        left: Math.max(6, Math.min(point.x, window.innerWidth - 250)),
        top: Math.max(
          36,
          Math.min(point.y, window.innerHeight - 60 - matches.length * 40),
        ),
      }}
      onToggle={(event) => {
        if (event.newState === "closed") close();
      }}
      onKeyDown={(e) => {
        if (
          e.key === "Enter" &&
          !e.nativeEvent.isComposing &&
          e.target instanceof HTMLInputElement &&
          matches[0]
        )
          choose(matches[0]);
      }}
    >
      {search}
      {matches.map((app) => (
        <button key={app.id} onClick={() => choose(app)}>
          {zh ? app.zh : app.en}
        </button>
      ))}
      {!matches.length && <span>{zh ? "无匹配应用" : "No matching apps"}</span>}
    </div>
  );
}
