import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Panel, useReactFlow } from "@xyflow/react";
import type { TextCommand, TextHistory } from "@omniflow/core";
import "./toolbar.css";

export type Tool = "select" | "hand" | "text";
import { Settings } from "./Settings";
import { usePreferences } from "./preferences";
function useLabels() {
  return usePreferences().zh
    ? {
        toolbar: "画布工具栏",
        workspace: "工作区",
        memory: "当前工作区 · 仅内存",
        rename: "重命名画布",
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
        memory: "Workspace · In memory",
        rename: "Rename canvas",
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
  return (
    <button
      type="button"
      aria-label={labels[icon]}
      title={labels[icon]}
      {...props}
    >
      <Icon name={icon} />
    </button>
  );
}

function CanvasName({
  name,
  rename,
}: {
  name: string;
  rename: (name: string) => void;
}) {
  const labels = useLabels();
  const [editing, setEditing] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return editing ? (
    <input
      autoFocus
      className="canvas-name"
      aria-label={labels.rename}
      defaultValue={name}
      onFocus={(event) => event.currentTarget.select()}
      onBlur={(event) => {
        rename(event.currentTarget.value);
        setEditing(false);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" || event.key === "Enter") {
          event.preventDefault();
          if (event.key === "Escape") event.currentTarget.value = name;
          event.currentTarget.blur();
          requestAnimationFrame(() => button.current?.focus());
        }
      }}
    />
  ) : (
    <button
      ref={button}
      className="canvas-name"
      title={name}
      aria-label={`${labels.rename}: ${name}`}
      onDoubleClick={() => setEditing(true)}
      onClick={(event) => {
        if (event.detail === 0) setEditing(true);
      }}
      onKeyDown={(event) => {
        if (event.key === "F2") setEditing(true);
      }}
    >
      {name}
    </button>
  );
}

type Props = {
  history: TextHistory;
  dispatch: (command: TextCommand) => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
  dragging: boolean;
};
export function CanvasToolbar({
  history,
  dispatch,
  tool,
  setTool,
  dragging,
}: Props) {
  const labels = useLabels();
  const { current, past, future } = history;
  const [popup, setPopup] = useState<"hover" | "pinned" | "settings" | null>(
    null,
  );
  const workspaceOpen = popup === "hover" || popup === "pinned";
  const workspace = useRef<HTMLButtonElement>(null);
  const settings = useRef<HTMLButtonElement>(null);
  const timer = useRef<number>(undefined);
  const flow = useReactFlow();
  const cancelTimer = () => window.clearTimeout(timer.current);
  useEffect(() => cancelTimer, []);
  useEffect(() => {
    if (dragging) {
      cancelTimer();
      setPopup(null);
    }
  }, [dragging]);
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        !event.ctrlKey ||
        event.altKey ||
        event.shiftKey ||
        event.key !== "," ||
        event.isComposing
      )
        return;
      event.preventDefault();
      cancelTimer();
      if (!dragging) setPopup("settings");
    }
    window.addEventListener("keydown", shortcut, true);
    return () => window.removeEventListener("keydown", shortcut, true);
  }, [dragging]);
  useEffect(() => {
    if (!workspaceOpen) return;
    const trigger = workspace.current;
    function dismiss() {
      cancelTimer();
      setPopup(null);
      trigger?.focus({ preventScroll: true });
    }
    function escape(event: KeyboardEvent) {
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
    <Panel
      position="bottom-center"
      className="canvas-toolbar"
      role="group"
      aria-label={labels.toolbar}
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
        <ToolButton
          icon="workspace"
          ref={workspace}
          aria-expanded={workspaceOpen}
          aria-controls={workspaceOpen ? "workspace" : undefined}
          onClick={() => {
            cancelTimer();
            setPopup(popup === "pinned" ? null : "pinned");
          }}
        />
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
            <strong>{labels.memory}</strong>
            <button
              aria-current="page"
              title={current.name}
              onClick={() => {
                setPopup(null);
                workspace.current?.focus();
                void flow.fitView({ minZoom: 1, maxZoom: 1 });
              }}
            >
              <Icon name="workspace" />
              <span>{current.name}</span>
              <Icon name="check" />
            </button>
          </div>
        )}
      </div>
      <CanvasName
        name={current.name}
        rename={(name) => dispatch({ type: "rename", name })}
      />
      <i />
      {(["select", "hand", "text"] as const).map((value) => (
        <ToolButton
          key={value}
          icon={value}
          aria-pressed={tool === value}
          onClick={() => setTool(value)}
        />
      ))}
      <i />
      <ToolButton
        icon="undo"
        disabled={dragging || !past.length}
        onClick={() => dispatch({ type: "undo" })}
      />
      <ToolButton
        icon="redo"
        disabled={dragging || !future.length}
        onClick={() => dispatch({ type: "redo" })}
      />
      <i />
      <ToolButton
        icon="settings"
        ref={settings}
        aria-haspopup="dialog"
        aria-keyshortcuts="Control+,"
        title={labels.settings + " (Ctrl+,)"}
        onClick={() => {
          cancelTimer();
          setPopup("settings");
        }}
      />
      {popup === "settings" && (
        <Settings
          onClose={() => {
            setPopup(null);
            if (document.activeElement === document.body)
              settings.current?.focus();
          }}
        />
      )}
    </Panel>
  );
}
