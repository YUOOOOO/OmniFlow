import { useEffect, useReducer, useState } from "react";
import {
  Background,
  Panel,
  ReactFlow,
  useReactFlow,
  useViewport,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { applyTextCommand, type Point, type TextHistory } from "@omniflow/core";
import "@xyflow/react/dist/style.css";
import "./canvas.css";

const zh = navigator.language.startsWith("zh");
const labels = zh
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
const initial: TextHistory = {
  current: {
    id: "sample",
    position: { x: 0, y: 0 },
    text: zh ? "从一个想法开始" : "Start with an idea",
  },
  past: [],
};
type Note = Node<{ text: string; commit: (text: string) => void }, "note">;

function NoteView({ data }: NodeProps<Note>) {
  const [editing, setEditing] = useState(false);
  return (
    <div className="note" onDoubleClick={() => setEditing(true)}>
      {editing ? (
        <textarea
          autoFocus
          className="nodrag nopan nowheel"
          aria-label={labels.edit}
          defaultValue={data.text}
          onBlur={(event) => {
            data.commit(event.currentTarget.value);
            setEditing(false);
          }}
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
        onClick={() => void flow.fitView({ minZoom: 1, maxZoom: 1 })}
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

export function Canvas() {
  const [{ current }, dispatch] = useReducer(applyTextCommand, initial);
  const [preview, setPreview] = useState<Point>();
  const [measured, setMeasured] = useState<Note["measured"]>();
  const [selected, setSelected] = useState(false);
  useEffect(() => {
    function undo(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.isComposing ||
        !event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.key.toLowerCase() !== "z" ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input,textarea,[contenteditable]"))
      )
        return;
      event.preventDefault();
      if (!preview) dispatch({ type: "undo" });
    }
    window.addEventListener("keydown", undo);
    return () => window.removeEventListener("keydown", undo);
  }, [preview]);
  const note: Note = {
    id: current.id,
    type: "note",
    selected,
    measured,
    position: preview ?? current.position,
    data: {
      text: current.text,
      commit: (text) => dispatch({ type: "edit", text }),
    },
  };
  return (
    <ReactFlow<Note>
      nodes={[note]}
      nodeTypes={nodeTypes}
      nodeOrigin={[0.5, 0.5]}
      onInit={(flow) => void flow.setCenter(0, 0, { zoom: 1 })}
      onNodesChange={(changes) => {
        for (const change of changes) {
          if (change.type === "select") setSelected(change.selected);
          if (change.type === "dimensions" && change.dimensions)
            setMeasured(change.dimensions);
        }
      }}
      onNodeDrag={(_, node) => setPreview(node.position)}
      onNodeDragStop={(_, node) => {
        setPreview(undefined);
        dispatch({ type: "move", position: node.position });
      }}
      nodeDragThreshold={0}
      panOnDrag={[1, 2]}
      zoomOnDoubleClick={false}
      minZoom={minZoom}
      maxZoom={maxZoom}
      deleteKeyCode={null}
      nodesConnectable={false}
      attributionPosition="bottom-left"
    >
      <Background gap={22} size={1} color="var(--dot)" />
      <ZoomPanel />
    </ReactFlow>
  );
}
