import { useEffect, useReducer, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  useViewport,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { applyTextCommand, type Point, type TextHistory } from "@omniflow/core";
import "@xyflow/react/dist/style.css";
import "./canvas.css";
import { CanvasToolbar, type Tool } from "./CanvasToolbar";

import { usePreferences, type Pattern } from "./preferences";

import { BackgroundMenu } from "./BackgroundMenu";
function useLabels() {
  return usePreferences().zh
    ? {
        edit: "编辑文本",
        reset: "复位视图",
        plus: "放大",
        minus: "缩小",
        hint: "双击编辑 · 拖动移动",
      }
    : {
        edit: "Edit text",
        reset: "Reset view",
        plus: "Zoom in",
        minus: "Zoom out",
        hint: "Double-click to edit · Drag to move",
      };
}
function initial(zh: boolean): TextHistory {
  return {
    current: {
      id: "canvas-1",
      name: zh ? "未命名画布" : "Untitled canvas",
      nodes: [
        {
          id: "sample",
          position: { x: 0, y: 0 },
          text: zh ? "从一个想法开始" : "Start with an idea",
        },
      ],
    },
    past: [],
    future: [],
  };
}
type Note = Node<
  {
    text: string;
    editing: boolean;
    edit: () => void;
    commit: (text: string) => void;
  },
  "note"
>;

function NoteView({ data }: NodeProps<Note>) {
  const labels = useLabels();
  return (
    <div className="note" onDoubleClick={data.edit}>
      {data.editing ? (
        <textarea
          autoFocus
          className="nodrag nopan nowheel nokey"
          aria-label={labels.edit}
          defaultValue={data.text}
          onBlur={(event) => data.commit(event.currentTarget.value)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (event.nativeEvent.isComposing) return;
            if (
              event.key === "Escape" ||
              (event.key === "Enter" && event.ctrlKey)
            )
              event.currentTarget.blur();
          }}
        />
      ) : (
        <div className="note-text">{data.text}</div>
      )}
      <small>{labels.hint}</small>
    </div>
  );
}
const nodeTypes = { note: NoteView };
const minZoom = 0.1;
const maxZoom = 2;
function ZoomPanel() {
  const labels = useLabels();
  const { zoom } = useViewport();
  const flow = useReactFlow();
  return (
    <Panel position="bottom-right" className="zoom-panel">
      <button
        title={labels.minus}
        aria-label={labels.minus}
        disabled={zoom <= minZoom}
        onClick={() => void flow.zoomOut()}
      >
        −
      </button>
      <button
        title={labels.reset}
        aria-label={labels.reset}
        onClick={() => {
          const selected = flow.getNodes().filter((node) => node.selected);
          void flow.fitView({
            minZoom: 1,
            maxZoom: 1,
            nodes: selected.length ? selected : undefined,
          });
        }}
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        title={labels.plus}
        aria-label={labels.plus}
        disabled={zoom >= maxZoom}
        onClick={() => void flow.zoomIn()}
      >
        +
      </button>
    </Panel>
  );
}

function CanvasView() {
  const flow = useReactFlow<Note>();
  const { preferences, zh } = usePreferences();
  const [history, dispatch] = useReducer(applyTextCommand, zh, initial);

  const [menu, setMenu] = useState<Point>();

  const [preview, setPreview] = useState<Map<string, Point>>();
  const [measured, setMeasured] = useState(new Map<string, Note["measured"]>());
  const [selected, setSelected] = useState(new Set<string>());
  const [editing, setEditing] = useState<string>();
  const [tool, setTool] = useState<Tool>("select");
  const [pattern, setPattern] = useState<Pattern>(preferences.background);
  const dragging = !!preview;
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !(event.ctrlKey || event.metaKey) ||
        event.altKey ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input,textarea,[contenteditable]"))
      )
        return;
      const key = event.key.toLowerCase();
      if (key !== "z" && (key !== "y" || event.shiftKey)) return;
      event.preventDefault();
      if (!dragging)
        dispatch({ type: event.shiftKey || key === "y" ? "redo" : "undo" });
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [dragging]);
  const notes: Note[] = history.current.nodes.map(({ id, text, position }) => ({
    id,
    type: "note",
    selected: selected.has(id),
    measured: measured.get(id),
    position: preview?.get(id) ?? position,
    data: {
      text,
      editing: editing === id && measured.has(id),
      edit: () => setEditing(id),
      commit: (text) => {
        dispatch({ type: "edit", id, text });
        setEditing(undefined);
      },
    },
  }));
  return (
    <>
      <ReactFlow<Note>
        snapToGrid={preferences.snap}
        snapGrid={[22, 22]}
        paneDragThreshold={3}
        onPaneContextMenu={(event) => {
          if (
            event.target instanceof Element &&
            event.target.matches(".react-flow__pane")
          )
            setMenu({ x: event.clientX, y: event.clientY });
        }}
        ariaLabelConfig={{
          "node.a11yDescription.default": zh
            ? "按回车或空格选中节点，方向键移动，Esc 取消选择。"
            : "Press Enter or Space to select, arrow keys to move and Escape to deselect.",
          "node.a11yDescription.ariaLiveMessage": ({ x, y }) =>
            zh
              ? `已移动到横坐标 ${x}，纵坐标 ${y}`
              : `Moved to x: ${x}, y: ${y}`,
        }}
        className={`mode-${tool}`}
        nodes={notes}
        nodeTypes={nodeTypes}
        nodeOrigin={[0.5, 0.5]}
        onInit={(flow) => void flow.setCenter(0, 0, { zoom: 1 })}
        onNodesChange={(changes) => {
          const positions = new Map<string, Point>();
          let moving = false;
          for (const change of changes) {
            if (change.type === "select")
              setSelected((previous) => {
                const next = new Set(previous);
                if (change.selected) next.add(change.id);
                else next.delete(change.id);
                return next;
              });
            if (change.type === "dimensions" && change.dimensions)
              setMeasured((previous) =>
                new Map(previous).set(change.id, change.dimensions),
              );
            if (change.type === "position" && change.position) {
              positions.set(change.id, change.position);
              moving ||= !!change.dragging;
            }
          }
          // React Flow emits the entire selection again on release. Only that batch enters history.
          if (positions.size) {
            setPreview(moving ? positions : undefined);
            if (!moving) dispatch({ type: "move", positions });
          }
        }}
        onPaneClick={(event) => {
          if (tool !== "text" || event.button !== 0) return;
          const id = crypto.randomUUID();
          const position = flow.screenToFlowPosition({
            x: event.clientX,
            y: event.clientY,
          });
          dispatch({ type: "add", node: { id, position, text: "" } });
          setSelected(new Set([id]));
          setEditing(id);
          setTool("select");
        }}
        nodeDragThreshold={0}
        selectionOnDrag={tool === "select"}
        selectionMode={
          preferences.selection === "partial"
            ? SelectionMode.Partial
            : SelectionMode.Full
        }
        nodesDraggable={tool === "select"}
        elementsSelectable={tool !== "hand"}
        panOnDrag={tool === "hand" ? [0, 1, 2] : [1, 2]}
        zoomOnDoubleClick={false}
        minZoom={minZoom}
        maxZoom={maxZoom}
        deleteKeyCode={null}
        nodesConnectable={false}
        attributionPosition="bottom-left"
      >
        {pattern !== "solid" && (
          <Background
            gap={22}
            size={1}
            variant={
              pattern === "dots"
                ? BackgroundVariant.Dots
                : BackgroundVariant.Lines
            }
            color="var(--dot)"
          />
        )}
        <ZoomPanel />
        <CanvasToolbar
          history={history}
          dispatch={dispatch}
          tool={tool}
          setTool={setTool}

          dragging={dragging}
        />
      </ReactFlow>
      {menu && (
        <BackgroundMenu
          point={menu}
          pattern={pattern}
          choose={setPattern}
          close={() => setMenu(undefined)}
        />
      )}
    </>
  );
}

export function Canvas() {
  return (
    <ReactFlowProvider>
      <CanvasView />
    </ReactFlowProvider>
  );
}
