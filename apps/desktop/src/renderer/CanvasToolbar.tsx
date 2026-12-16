import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Panel, useReactFlow } from "@xyflow/react";
import type { Navigation, Session } from "../workspace";
import type { TextCommand, TextHistory } from "@omniflow/core";
import "./toolbar.css";

import {
  commands,
  useCommands,
  useCanvasCommands,
  type Tool,
  type Popup,
} from "./commands";
import { Settings } from "./Settings";
import { usePreferences } from "./preferences";
function useLabels() {
  return usePreferences().zh
    ? {
        toolbar: "画布工具栏",
        workspace: "工作区",
        select: "选择",
        hand: "抓手",
        text: "文本",
        undo: "撤销",
        redo: "重做",
        settings: "设置",
      }
    : {
        toolbar: "Canvas tools",
        workspace: "Workspace",
        select: "Select",
        hand: "Hand",
        text: "Text",
        undo: "Undo",
        redo: "Redo",
        settings: "Settings",
      };
}
const paths = {
  workspace:
    "M5 3.5h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM9 4v16m0-10h12",
  select: "M4 3.5 20.5 11l-7 2.3L11 20.5Z",
  hand: "M8 12V5a1.6 1.6 0 0 1 3.2 0v6-8a1.6 1.6 0 0 1 3.2 0v8-6.3a1.6 1.6 0 0 1 3.2 0V12 8a1.6 1.6 0 0 1 3.2 0v6.5a7 7 0 0 1-7 7h-1.4c-3 0-4.7-1.6-6.1-3.6L2.8 12a1.8 1.8 0 0 1 2.9-2L8 13.5Z",
  text: "M4 8V4.5h16V8m-8-3.5v15m-4 0h8",
  undo: "M9 5 3.5 10.5 9 16m-5.5-5.5H14a6.5 6.5 0 0 1 6.5 6.5v1",
  redo: "M15 5 20.5 10.5 15 16m5.5-5.5H10A6.5 6.5 0 0 0 3.5 17v1",
  settings:
    "M9.5 4 10 2h4l.5 2 2.2 1.3 2-.6 2 3.5-1.5 1.5v4.6l1.5 1.5-2 3.5-2-.6-2.2 1.3-.5 2h-4l-.5-2-2.2-1.3-2 .6-2-3.5 1.5-1.5V9.7L3.3 8.2l2-3.5 2 .6ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z",
  check: "m5 12 4.5 4.5L19 7",
};
function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      width="19"
      height="19"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
function ToolButton({
  icon,
  ...props
}: ComponentProps<"button"> & { icon: Exclude<keyof typeof paths, "check"> }) {
  const labels = useLabels();
  const { hints } = useCommands();
  return (
    <button
      type="button"
      aria-label={labels[icon]}
      {...hints(icon, labels[icon])}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}

type NavigationProps = {
  session: Session;
  navigate: (request: Navigation) => void;
};
function WorkspaceMenu({
  session,
  navigate,
  close,
  currentName,
  rename,
}: NavigationProps & {
  rename: (name: string) => void;
  close: () => void;
  currentName: string;
}) {
  const { zh, preferences } = usePreferences();
  const flow = useReactFlow();
  const [editing, setEditing] = useState<string>();
  const renameLabel = zh ? "重命名画布" : "Rename canvas";
  const [query, setQuery] = useState("");
  const { workspaceId, canvasId } = session.document;
  const defaults = { zh, background: preferences.background };
  function go(request: Navigation) {
    close();
    navigate(request);
  }
  const search = zh ? "搜索画布" : "Search canvases";
  const list = session.canvases
    .map((item) =>
      item.id === canvasId ? { ...item, name: currentName } : item,
    )
    .filter((item) =>
      item.name.toLowerCase().includes(query.trim().toLowerCase()),
    );
  return (
    <>
      <select
        aria-label={zh ? "切换工作区" : "Switch workspace"}
        value={workspaceId}
        onChange={(event) => go({ type: "workspace", id: event.target.value })}
      >
        {session.workspaces.map((item) => (
          <option key={item.id} value={item.id}>
            {item.isDefault
              ? zh
                ? "默认工作区"
                : "Default workspace"
              : item.name}
          </option>
        ))}
      </select>
      <input
        type="search"
        aria-label={search}
        placeholder={search}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      {list.map(({ id, name }) => (
        <div className="canvas-entry" key={id}>
          {editing === id ? (
            <input
              autoFocus
              className="canvas-rename"
              aria-label={renameLabel}
              defaultValue={name}
              maxLength={256}
              onFocus={(e) => e.currentTarget.select()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.nativeEvent.isComposing) return;
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.currentTarget.blur();
                }
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.currentTarget.value = name;
                  setEditing(undefined);
                }
              }}
              onBlur={(e) => {
                const next = e.currentTarget.value.trim();
                setEditing(undefined);
                if (!next || next === name) return;
                if (id === canvasId) rename(next);
                else
                  navigate({
                    type: "renameCanvas",
                    id,
                    workspaceId,
                    previous: name,
                    name: next,
                  });
              }}
            />
          ) : (
            <>
              <button
                aria-current={id === canvasId ? "page" : undefined}
                title={name}
                onClick={() => {
                  if (id === canvasId) {
                    close();
                    void flow.fitView({ minZoom: 1, maxZoom: 1 });
                  } else go({ type: "canvas", id });
                }}
              >
                <Icon name="workspace" />
                <span>{name}</span>
                {id === canvasId && <Icon name="check" />}
              </button>
              <button
                className="rename-action"
                title={renameLabel}
                aria-label={renameLabel + " · " + name}
                onClick={() => setEditing(id)}
              >
                <svg
                  width="16"
                  height="16"
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                >
                  <path d="M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4" />
                </svg>
              </button>
            </>
          )}
        </div>
      ))}
      {!list.length && (
        <strong>{zh ? "没有匹配的画布" : "No matching canvases"}</strong>
      )}
      <button onClick={() => go({ type: "newCanvas", ...defaults })}>
        {zh ? "新建画布" : "New canvas"}
      </button>
      <div className="workspace-actions">
        <button onClick={() => go({ type: "open" })}>
          {zh ? "打开工作区" : "Open workspace"}
        </button>
        <button onClick={() => go({ type: "create", ...defaults })}>
          {zh ? "新建工作区" : "New workspace"}
        </button>
      </div>
    </>
  );
}

type Props = NavigationProps & {
  history: TextHistory;
  dispatch: (command: TextCommand) => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
  dragging: boolean;
};
export function CanvasToolbar({
  session,
  navigate,
  history,
  dispatch,
  tool,
  setTool,
  dragging,
}: Props) {
  const labels = useLabels();
  const { current, past, future } = history;
  const [popup, setPopup] = useState<Popup>(null);
  const workspaceOpen = popup === "hover" || popup === "pinned";
  const workspace = useRef<HTMLButtonElement>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>(undefined);
  const cancelTimer = () => window.clearTimeout(timer.current);
  useEffect(() => cancelTimer, []);
  useEffect(() => {
    if (dragging) {
      cancelTimer();
      setPopup(null);
    }
  }, [dragging]);
  useCanvasCommands(setTool, dispatch, setPopup, timer, dragging);
  useEffect(() => {
    if (!workspaceOpen) return;
    const trigger = workspace.current;
    function dismiss() {
      cancelTimer();
      setPopup(null);
      trigger?.focus({ preventScroll: true });
    }
    function escape(event: KeyboardEvent) {
      if (
        event.target instanceof Element &&
        event.target.matches(".canvas-rename")
      )
        return;
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }
    function outside(event: MouseEvent) {
      if (
        !(event.target instanceof Element) ||
        trigger?.parentElement?.contains(event.target)
      )
        return;
      if (event.target.matches(".react-flow__pane")) {
        event.stopPropagation();
        dismiss();
      } else setPopup(null);
    }
    window.addEventListener("keydown", escape, true);
    window.addEventListener("click", outside, true);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("click", outside, true);
    };
  }, [workspaceOpen]);
  return (
    <>
      <Panel
        position="bottom-left"
        className="canvas-toolbar canvas-switcher"
        role="group"
        aria-label={labels.workspace}
      >
        <div
          className="tool-anchor"
          onPointerEnter={(event) => {
            cancelTimer();
            if (
              !popup &&
              !dragging &&
              !event.buttons &&
              event.pointerType === "mouse"
            )
              timer.current = window.setTimeout(() => setPopup("hover"), 250);
          }}
          onPointerLeave={() => {
            cancelTimer();
            if (popup === "hover")
              timer.current = window.setTimeout(() => setPopup(null), 160);
          }}
        >
          <button
            type="button"
            className="canvas-trigger"
            title={current.name}
            aria-label={labels.workspace + " · " + current.name}
            ref={workspace}
            aria-expanded={workspaceOpen}
            aria-controls={workspaceOpen ? "workspace" : undefined}
            onClick={() => {
              cancelTimer();
              setPopup(popup === "pinned" ? null : "pinned");
            }}
          >
            <Icon name="workspace" />
            <span className="canvas-name">{current.name}</span>
          </button>
          {workspaceOpen && (
            <div
              id="workspace"
              role="group"
              aria-label={labels.workspace}
              className="tool-popup workspace-popup"
              onFocus={() => {
                cancelTimer();
                setPopup("pinned");
              }}
            >
              <WorkspaceMenu
                session={session}
                navigate={navigate}
                currentName={current.name}
                rename={(name) => dispatch({ type: "rename", name })}
                close={() => {
                  setPopup(null);
                  workspace.current?.focus();
                }}
              />
            </div>
          )}
        </div>
      </Panel>
      <Panel
        position="bottom-center"
        className="canvas-toolbar"
        role="group"
        aria-label={labels.toolbar}
      >
        {(["select", "hand", "text"] as const).map((value) => (
          <ToolButton
            key={value}
            icon={value}
            aria-pressed={tool === value}
            onClick={() => commands.execute(value)}
          />
        ))}
        <i />
        <ToolButton
          icon="undo"
          disabled={dragging || !past.length}
          onClick={() => commands.execute("undo")}
        />
        <ToolButton
          icon="redo"
          disabled={dragging || !future.length}
          onClick={() => commands.execute("redo")}
        />
        <i />
        <ToolButton
          icon="settings"
          ref={settings}
          aria-haspopup="dialog"
          onClick={() => commands.execute("settings")}
        />
        {(popup === "settings" || popup === "shortcuts") && (
          <Settings
            shortcuts={popup === "shortcuts"}
            onClose={() => {
              setPopup(null);
              if (document.activeElement === document.body)
                settings.current?.focus();
            }}
          />
        )}
      </Panel>
    </>
  );
}
