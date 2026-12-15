import { minZoom, maxZoom, parseZoom } from "./zoom";
import { useLayoutEffect, useRef, useState } from "react";
import { copyNodes, hasClipboard, pasteNodes, setPastePoint } from "./nodeClipboard";
import { viewportMemory } from "./viewport";
import type { Editor } from "./Workspace";
import type { Session } from "../workspace";
type Props = { editor: Editor; session: Session };
import { commands, useCommands, type Tool } from "./commands";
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
import type { Point } from "@omniflow/core";
import "@xyflow/react/dist/style.css";
import "./canvas.css";
import { CanvasToolbar } from "./CanvasToolbar";

import { usePreferences } from "./preferences";

import { BackgroundMenu } from "./BackgroundMenu";
function useLabels() {
  return usePreferences().zh
    ? {
        edit: "编辑文本",
        percentage: "缩放比例",
        reset: "复位视图",
        plus: "放大",
        minus: "缩小",
        hint: "双击编辑 · 拖动移动",
      }
    : {
        edit: "Edit text",
        percentage: "Zoom percentage",
        reset: "Reset view",
        plus: "Zoom in",
        minus: "Zoom out",
        hint: "Double-click to edit · Drag to move",
      };
}
type Note = Node<
  {
    text: string;
    editing: boolean;
    edit: () => void;
    commit: (text: string, finished: boolean) => void;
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
          onChange={(event) => data.commit(event.currentTarget.value, false)}
          onBlur={(event) => data.commit(event.currentTarget.value, true)}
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

function ZoomPanel() {
  const labels = useLabels();
  const { zoom } = useViewport();
  const flow = useReactFlow();
  const [editing, setEditing] = useState(false);
  const percent = Math.round(zoom * 100);
  const { hints } = useCommands();
  return (
    <Panel position="bottom-right" className="zoom-panel">
      <button
        {...hints("minus", labels.minus)}
        aria-label={labels.minus}
        disabled={zoom <= minZoom}
        onClick={() => commands.execute("minus")}
      >
        −
      </button>
      {editing ? (
        <input
          autoFocus
          className="zoom-value nodrag nopan nowheel nokey"
          aria-label={labels.percentage}
          inputMode="decimal"
          defaultValue={percent}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => setEditing(false)}
          onKeyDown={(event) => {
            event.stopPropagation();
            if (
              event.nativeEvent.isComposing ||
              event.nativeEvent.keyCode === 229
            )
              return;
            if (event.key !== "Enter" && event.key !== "Escape") return;
            event.preventDefault();
            if (event.key === "Enter") {
              const scale = parseZoom(event.currentTarget.value);
              if (scale !== null) void flow.zoomTo(scale);
            }
            setEditing(false);
          }}
        />
      ) : (
        <button
          className="zoom-value"
          aria-label={labels.percentage + " " + percent + "%"}
          title={labels.percentage}
          onClick={() => setEditing(true)}
        >
          {percent}%
        </button>
      )}
      <button
        {...hints("plus", labels.plus)}
        aria-label={labels.plus}
        disabled={zoom >= maxZoom}
        onClick={() => commands.execute("plus")}
      >
        +
      </button>
      <button
        {...hints("reset", labels.reset)}
        aria-label={labels.reset}
        onClick={() => commands.execute("reset")}
      >
        <svg
          aria-hidden="true"
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m13-5v3a2 2 0 0 1-2 2h-3" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      </button>
    </Panel>
  );
}

function CanvasView({ editor, session }: Props) {
  const flow = useReactFlow<Note>();
  const { preferences, zh } = usePreferences();
  const { history, background: pattern } = session.document;
  const { dispatch, setPattern } = editor;
  // Workspace keys this component by both IDs. The flow fills the content window.
  const [memory] = useState(() =>
    viewportMemory(
      session.document.workspaceId,
      session.document.canvasId,
      () => window.localStorage,
    ),
  );
  const [initial] = useState(() => memory.viewport(window));
  useLayoutEffect(() => {
    const resize = () => void flow.setViewport(memory.viewport(window));
    window.addEventListener("resize", resize);
    window.addEventListener("beforeunload", memory.flush);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("beforeunload", memory.flush);
      memory.flush();
    };
  }, [memory, flow.setViewport]);

  const [menu, setMenu] = useState<{ point: Point; nodeId?: string }>();
  const panned = useRef(false);
  function addText(point: Point) {
    const id = crypto.randomUUID();
    const position = flow.screenToFlowPosition(point);
    dispatch({ type: "add", node: { id, position, text: "" } });
    setSelected(new Set([id]));
    setEditing(id);
    setTool("select");
  }

  const [preview, setPreview] = useState<Map<string, Point>>();
  const [measured, setMeasured] = useState(new Map<string, Note["measured"]>());
  const [selected, setSelected] = useState(new Set<string>());
  const [editing, setEditing] = useState<string>();
  const [tool, setTool] = useState<Tool>("select");
  const dragging = !!preview;
  const actions = useRef({ selected, nodes: history.current.nodes });
  useLayoutEffect(() => {
    actions.current = { selected, nodes: history.current.nodes };
  }, [selected, history.current.nodes]);
  useLayoutEffect(() => {
    function change(mode: "copy" | "cut" | "delete") {
      const { nodes, selected } = actions.current;
      const batch = nodes.filter((node) => selected.has(node.id));
      if (!batch.length) return;
      if (mode !== "delete") copyNodes(batch);
      if (mode !== "copy") {
        dispatch({ type: "remove", ids: selected });
        setSelected(new Set());
        setEditing(undefined);
      }
    }
    function paste() {
      const nodes = pasteNodes();
      if (!nodes.length) return;
      dispatch({ type: "paste", nodes });
      setSelected(new Set(nodes.map((node) => node.id)));
      setEditing(undefined);
      setTool("select");
    }
    const dispose = [
      commands.register({
        id: "copy",
        name: { zh: "复制节点", en: "Copy nodes" },
        category: "edit",
        defaults: ["Ctrl+C"],
        run: () => change("copy"),
      }),
      commands.register({
        id: "cut",
        name: { zh: "剪切节点", en: "Cut nodes" },
        category: "edit",
        defaults: ["Ctrl+X"],
        run: () => change("cut"),
      }),
      commands.register({
        id: "paste",
        name: { zh: "粘贴节点", en: "Paste nodes" },
        category: "edit",
        defaults: ["Ctrl+V"],
        run: paste,
      }),
      commands.register({
        id: "delete",
        name: { zh: "删除节点", en: "Delete nodes" },
        category: "edit",
        defaults: ["Delete", "Backspace"],
        run: () => change("delete"),
      }),
    ];
    return () => {
      setPastePoint(undefined);
      dispose.forEach((remove) => remove());
    };
  }, [dispatch]);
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
      commit: (text, finished) => {
        editor.edit(id, text, finished);
        if (finished) setEditing(undefined);
      },
    },
  }));
  return (
    <>
      <ReactFlow<Note>
        snapToGrid={preferences.snap}
        snapGrid={[22, 22]}
        paneDragThreshold={3}
        onPointerDownCapture={() => {
          panned.current = false;
        }}
        onMoveStart={() => {
          panned.current = true;
        }}
        onNodeContextMenu={(event, node) => {
          if (
            event.target instanceof Element &&
            event.target.closest("textarea,input,select,[contenteditable]")
          )
            return;
          event.preventDefault();
          if (panned.current) return;
          if (!selected.has(node.id)) setSelected(new Set([node.id]));
          setMenu({
            point: { x: event.clientX, y: event.clientY },
            nodeId: node.id,
          });
        }}
        onPaneContextMenu={(event) => {
          if (
            event.target instanceof Element &&
            event.target.matches(".react-flow__pane")
          )
            setMenu({ point: { x: event.clientX, y: event.clientY } });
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
        defaultViewport={initial}
        onViewportChange={(viewport) => memory.move(viewport, window)}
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
          addText({ x: event.clientX, y: event.clientY });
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
          navigate={editor.navigate}
          session={session}
          history={history}
          dispatch={dispatch}
          tool={tool}
          setTool={setTool}

          dragging={dragging}
        />
      </ReactFlow>
      {menu && (
        <BackgroundMenu
          canPaste={hasClipboard()}
          onEditAction={(action, point) => {
            if (action === "paste") setPastePoint(flow.screenToFlowPosition(point));
            commands.execute(action);
          }
          point={menu.point}
          node={!!menu.nodeId}
          primary={() =>
            menu.nodeId ? setEditing(menu.nodeId) : addText(menu.point)
          }
          selectAll={() => setSelected(new Set(notes.map((note) => note.id)))}
          reset={() => commands.execute("reset")}
          pattern={pattern}
          choose={setPattern}
          close={() => setMenu(undefined)}
        />
      )}
    </>
  );
}

export function Canvas(props: Props) {
  return (
    <ReactFlowProvider>
      <CanvasView {...props} />
    </ReactFlowProvider>
  );
}
