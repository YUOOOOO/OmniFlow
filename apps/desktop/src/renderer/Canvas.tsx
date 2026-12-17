import { Transfers } from "./Transfers";
import { AppWindow } from "./AppWindow";
import { appEnabled } from "./appViews";
import { WorkspaceSearch } from "./Navigation";
import { alignDrag, type Guides } from "./smartGuides";
import { minZoom, maxZoom, parseZoom } from "./zoom";
import { useLayoutEffect, useState, useRef, type PointerEvent } from "react";
import {
  copyNodes,
  hasClipboard,
  pasteNodes,
  setPastePoint,
} from "./nodeClipboard";
import { viewportMemory } from "./viewport";
import type { Editor } from "./Workspace";
import type { Session } from "../workspace";
function GuideOverlay({
  guides,
  lines,
}: {
  guides: Guides;
  lines: Map<string, InsertLine>;
}) {
  const { x, y, zoom } = useViewport();
  return (
    <svg
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 4,
        stroke: "var(--focus)",
      }}
    >
      {guides.x !== undefined && (
        <line
          className="smart-guide"
          x1={x + zoom * guides.x}
          x2={x + zoom * guides.x}
          y2="100%"
        />
      )}
      {guides.y !== undefined && (
        <line
          className="smart-guide"
          y1={y + zoom * guides.y}
          y2={y + zoom * guides.y}
          x2="100%"
        />
      )}
      {Array.from(lines, ([id, line]) => (
        <line
          key={id}
          strokeWidth={3}
          strokeLinecap="round"
          x1={x + zoom * line.x1}
          x2={x + zoom * line.x2}
          y1={y + zoom * line.y1}
          y2={y + zoom * line.y2}
        />
      ))}
    </svg>
  );
}

type Props = { editor: Editor; session: Session };
import { commands, useCommands, type Tool } from "./commands";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useReactFlow,
  useViewport,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import {
  paddedContainers,
  containerMinimum,
  type InsertLine,
  layerOrder,
  layerState,
  groupMove,
  scaleGroup,
  groupSelection,
  type Group,
  type Point,
} from "@omniflow/core";
import "@xyflow/react/dist/style.css";
import "./canvas.css";
import { CanvasToolbar } from "./CanvasToolbar";

import { AppPicker } from "./Applications";
import {
  applicationFor,
  applications,
  createInstance,
  type AppInstance,
  type Application,
  legacyNodeKind,
} from "@omniflow/core";
import { NoteSettings, usePreferences } from "./preferences";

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
type SizePreview = {
  id: string;
  width: number;
  height: number;
  position: Point;
};
type CanvasNode = Node<
  {
    workspaceId: string;
    canvasId: string;
    spawn: import("./appViews").AppViewProps["spawn"];
    notes: import("./appViews").AppViewProps["notes"];
    flush: () => Promise<boolean>;
    app?: AppInstance;
    locked: boolean;
    group?: Group;
    drop?: boolean;
    text: string;
    width?: number;
    height?: number;
    position: Point;
    preview: (value?: SizePreview) => void;
    resize: (value?: SizePreview) => void;
    resizing: boolean;
    exitResize: () => void;
    editing: boolean;
    edit: () => void;
    commit: (text: string, finished: boolean) => void;
  },
  "note"
>;

function SizeControls({
  id,
  data,
}: Pick<NodeProps<CanvasNode>, "id" | "data">) {
  const { zh } = usePreferences();
  const { zoom } = useViewport();
  const start = useRef<{
    pointer: number;
    x: number;
    y: number;
    width: number;
    height: number;
    position: Point;
    zoom: number;
  } | null>(null);
  function cancel() {
    if (start.current) {
      start.current = null;
      data.preview();
    }
  }
  function update(event: PointerEvent<HTMLButtonElement>, finish: boolean) {
    const origin = start.current;
    if (!origin || event.pointerId !== origin.pointer) return;
    const definition = applicationFor(data.app);
    const minimum = definition?.window ? definition.minimumSize : undefined;
    const width = Math.min(
      16384,
      Math.max(
        data.group?.kind === "container"
          ? containerMinimum.width
          : (minimum?.width ?? 180),
        Math.round(origin.width + (event.clientX - origin.x) / origin.zoom),
      ),
    );
    const height = Math.min(
      16384,
      Math.max(
        data.group?.kind === "container"
          ? containerMinimum.height
          : (minimum?.height ?? 110),
        Math.round(origin.height + (event.clientY - origin.y) / origin.zoom),
      ),
    );
    // React Flow positions notes by their centre. Keep the opposite corner fixed.
    const value = {
      id,
      width,
      height,
      position: {
        x: origin.position.x + (width - origin.width) / 2,
        y: origin.position.y + (height - origin.height) / 2,
      },
    };
    const changed = width !== origin.width || height !== origin.height;
    if (!finish) data.preview(changed ? value : undefined);
    else {
      cancel();
      if (changed) data.resize(value);
    }
  }
  const resizeLabel = zh ? "调整尺寸" : "Resize";
  return (
    <button
      className="note-resize nodrag nopan"
      style={{ transform: "scale(" + 1 / zoom + ")" }}
      title={resizeLabel}
      aria-label={resizeLabel}
      onDoubleClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        if (e.button !== 0 || start.current) return;
        const note = e.currentTarget.parentElement!;
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = {
          pointer: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          width: note.offsetWidth,
          height: note.offsetHeight,
          zoom,
          position: data.position,
        };
      }}
      onPointerMove={(e) => update(e, false)}
      onPointerUp={(e) => update(e, true)}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    />
  );
}
function AppNode({ data, id, selected }: NodeProps<CanvasNode>) {
  const labels = useLabels();
  const { zh, preferences } = usePreferences();
  const app = applicationFor(data.app);
  if (!app || !appEnabled(app, preferences))
    return (
      <div className="note" style={{ width: data.width, height: data.height }}>
        <b>
          {app
            ? zh
              ? app.zh + "已停用"
              : app.en + " disabled"
            : zh
              ? "应用不可用"
              : "App unavailable"}
        </b>
        <small>
          {app
            ? zh
              ? "在应用中心重新启用"
              : "Enable in App Center"
            : data.app?.type}
        </small>
      </div>
    );
  if (app.window && data.app)
    return (
      <AppWindow
        key={app.id}
        workspaceId={data.workspaceId}
        canvasId={data.canvasId}
        flush={data.flush}
        spawn={data.spawn}
        notes={data.notes}
        app={app}
        instance={data.app}
        id={id}
        text={data.text}
        commit={data.commit}
        locked={data.locked}
        exitResize={data.exitResize}
        width={data.width}
        height={data.height}
        resizeHandle={
          selected && data.resizing && !data.locked ? (
            <SizeControls id={id} data={data} />
          ) : null
        }
      />
    );
  if (data.group)
    return (
      <div
        className={
          "group-frame " + data.group.background + (data.drop ? " drop" : "")
        }
        style={{
          width: data.group.collapsed ? 220 : data.width,
          height: data.group.collapsed ? 44 : data.height,
          borderStyle: data.group.border,
        }}
      >
        {data.editing ? (
          <input
            className="nodrag nopan nokey"
            aria-label={zh ? "容器名称" : "Container name"}
            autoFocus
            maxLength={256}
            defaultValue={data.text}
            onFocus={(e) => e.target.select()}
            onBlur={(e) =>
              data.commit(e.target.value.trim() || data.text, true)
            }
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") e.currentTarget.value = data.text;
              if (e.key === "Escape" || e.key === "Enter")
                e.currentTarget.blur();
            }}
          />
        ) : (
          <div className="group-title" title={data.text}>
            {data.text}
          </div>
        )}
        {selected && data.resizing && !data.group.collapsed && (
          <SizeControls id={id} data={data} />
        )}
      </div>
    );
  return (
    <div
      className="note"
      data-fixed={data.height ? true : undefined}
      style={{
        width: data.width,
        height: data.height,
        boxSizing: data.width ? "border-box" : undefined,
      }}
      onDoubleClick={data.edit}
    >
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
      {selected && data.resizing && !data.editing && (
        <SizeControls id={id} data={data} />
      )}
    </div>
  );
}
const nodeTypes = { note: AppNode };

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

function canvasSize() {
  return {
    innerWidth: window.innerWidth,
    innerHeight: window.innerHeight - 34,
  };
}
function CanvasView({ editor, session }: Props) {
  const flow = useReactFlow<CanvasNode>();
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
  const [initial] = useState(() => memory.viewport(canvasSize()));
  useLayoutEffect(() => {
    const resize = () => void flow.setViewport(memory.viewport(canvasSize()));
    window.addEventListener("resize", resize);
    window.addEventListener("beforeunload", memory.flush);
    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("beforeunload", memory.flush);
      memory.flush();
    };
  }, [memory, flow.setViewport]);

  const [menu, setMenu] = useState<{ point: Point; nodeId?: string }>();
  useLayoutEffect(() => {
    const dispose = applications
      .filter((app) => app.window)
      .map((app) =>
        commands.register({
          id: app.shortcut.id,
          name: { zh: app.shortcut.zh, en: app.shortcut.en },
          category: "plugins",
          defaults: [app.shortcut.key],
          run: () =>
            addInstance(
              { x: window.innerWidth / 2, y: window.innerHeight / 2 },
              app,
            ),
        }),
      );
    return () => dispose.forEach((remove) => remove());
  }, [preferences, flow, dispatch]);
  const panned = useRef(false);
  const [picker, setPicker] = useState<Point>();
  function addInstance(point: Point, app: Application = applications[0]) {
    setPicker(undefined);
    if (!appEnabled(app, preferences)) return;
    const id = crypto.randomUUID();
    const position = flow.screenToFlowPosition(point);
    dispatch({ type: "add", node: createInstance(app, id, position) });
    setSelected(new Set([id]));
    setEditing(app.window ? undefined : id);
    setTool("select");
  }

  const [measured, setMeasured] = useState(
    new Map<string, CanvasNode["measured"]>(),
  );
  // ResizeObserver replaces this map. Keep the first sample through the release batch.
  const [preview, setPreview] = useState<{
    measured: typeof measured;
    positions: Map<string, Point>;
    guides: Guides;
  }>();
  const drag = useRef<typeof measured | "cancelled" | undefined>(undefined);
  useLayoutEffect(() => {
    function cancel() {
      if (!drag.current || drag.current === "cancelled") return;
      drag.current = "cancelled";
      setPreview(undefined);
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") cancel();
    }
    window.addEventListener("keydown", escape, true);
    window.addEventListener("pointercancel", cancel, true);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", escape, true);
      window.removeEventListener("pointercancel", cancel, true);
      window.removeEventListener("blur", cancel);
    };
  }, []);
  const [selected, setSelected] = useState(new Set<string>());
  const [editing, setEditing] = useState<string>();
  const [tool, setTool] = useState<Tool>("select");
  function createGroup(kind: Group["kind"]) {
    const ids = new Set(
      history.current.nodes.filter((n) => selected.has(n.id)).map((n) => n.id),
    );
    if (
      ids.size < (kind === "ordinary" ? 2 : 1) ||
      history.current.nodes.some((n) => ids.has(n.id) && (n.group || n.groupId))
    )
      return;
    const id = crypto.randomUUID();
    dispatch({
      type: "group",
      kind,
      id,
      ids,
      measured,
      text:
        kind === "ordinary"
          ? zh
            ? "普通组"
            : "Group"
          : zh
            ? "容器组"
            : "Container",
    });
    setSelected(new Set([id]));
  }
  const actions = useRef({
    selected,
    nodes: history.current.nodes,
    createGroup,
  });
  useLayoutEffect(() => {
    actions.current = { selected, nodes: history.current.nodes, createGroup };
  });
  useLayoutEffect(() => {
    function change(mode: "copy" | "cut" | "delete") {
      const { nodes, selected } = actions.current;
      const ids = groupSelection(nodes, selected);
      const batch = nodes.filter((node) => ids.has(node.id));
      if (
        !batch.length ||
        (mode !== "copy" && batch.some((n) => n.locked || n.hidden))
      )
        return;
      if (
        mode !== "copy" &&
        batch.some((n) => n.app?.type === "terminal") &&
        !window.confirm(
          document.documentElement.lang === "zh-CN"
            ? "移除终端将结束对应会话。继续吗？"
            : "Removing a terminal ends its session. Continue?",
        )
      )
        return;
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
      setSelected(
        new Set(nodes.filter((n) => !n.groupId).map((node) => node.id)),
      );
      setEditing(undefined);
      setTool("select");
    }
    const dispose = [
      commands.register({
        id: "group",
        name: { zh: "普通组", en: "Group" },
        category: "edit",
        defaults: ["Ctrl+G"],
        run: () => actions.current.createGroup("ordinary"),
      }),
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
  // ResizeObserver reports preview dimensions. Keep the original map until release.
  const [baseline, setBaseline] = useState<typeof measured>();
  const [size, setSize] = useState<SizePreview>();
  const [resizing, setResizing] = useState<string>();
  function exitResize() {
    setResizing(undefined);
    setBaseline(undefined);
    setSize(undefined);
  }
  useLayoutEffect(() => {
    if (!resizing) return;
    if (
      editing ||
      !selected.has(resizing) ||
      selected.size !== 1 ||
      !history.current.nodes.some((node) => node.id === resizing)
    ) {
      exitResize();
      return;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.isComposing) exitResize();
    }
    window.addEventListener("keydown", escape, true);
    return () => window.removeEventListener("keydown", escape, true);
  }, [resizing, editing, selected, history.current.nodes]);
  const dragging = !!preview || !!size;
  const geometry = preview?.measured ?? baseline ?? measured;
  const source = paddedContainers(history.current.nodes, geometry);
  const frame = size && source.find((n) => n.id === size.id && n.group);
  const lines = new Map<string, InsertLine>();
  const dropTargets = new Set<string>();
  const displayed = frame
    ? scaleGroup(
        source,
        frame,
        size.width,
        size.height,
        size.position,
        baseline ?? measured,
      )
    : size
      ? paddedContainers(
          source.map((n) => (n.id === size.id ? { ...n, ...size } : n)),
          baseline ?? measured,
        )
      : preview
        ? groupMove(
            source,
            preview.positions,
            geometry,
            true,
            dropTargets,
            lines,
          )
        : source;
  const [revealed, setRevealed] = useState<string>();
  const collapsed = new Set(
    source
      .filter((n) => n.group?.collapsed && n.id !== revealed)
      .map((n) => n.id),
  );
  const selectedContainers = new Set(
    source
      .filter((n) => n.group?.kind === "container" && selected.has(n.id))
      .map((n) => n.id),
  );
  const { hidden, locked } = layerState(displayed);
  const notes: CanvasNode[] = layerOrder(displayed)
    .filter((n) => !hidden.has(n.id))
    .filter((n) => !n.groupId || !collapsed.has(n.groupId))
    .map((node, index) => {
      const { id, text, position, width, height, group, groupId } = node;
      return {
        zIndex: index,
        draggable: locked.has(id) ? false : undefined,
        id,
        type: "note",
        selected: selected.has(id),
        className:
          groupId && selectedContainers.has(groupId)
            ? "in-selected-container"
            : undefined,
        measured: (preview?.measured ?? measured).get(id),
        position,
        data: {
          workspaceId: session.document.workspaceId,
          canvasId: session.document.canvasId,
          flush: editor.retry,
          notes:
            node.app?.type === "dsh"
              ? history.current.nodes.filter(
                  (n) => n.app?.type === "notes" && n.app.version === 1,
                )
              : [],
          spawn: (type, value) => {
            const types = type === "pair" ? ["git", "terminal"] : [type];
            const batch = [];
            for (const kind of types) {
              const app = applications.find((a) => a.id === kind);
              if (
                !app?.window ||
                !appEnabled(app, preferences) ||
                locked.has(id)
              )
                return false;
              const next = createInstance(app, crypto.randomUUID(), {
                x:
                  position.x +
                  (width ?? 600) / 2 +
                  app.defaultSize.width / 2 +
                  32,
                y: position.y + batch.length * 420,
              });
              const created =
                kind === "terminal" && next.app
                  ? { ...next, app: { ...next.app, payload: value } }
                  : { ...next, text: value };
              batch.push(created);
            }
            dispatch({ type: "paste", nodes: batch });
            setSelected(new Set(batch.map((n) => n.id)));
            return true;
          },
          app: node.app,
          locked: locked.has(id),
          group:
            group?.collapsed && id === revealed
              ? { ...group, collapsed: false }
              : group,
          drop: dropTargets.has(id),
          text,
          position,
          width,
          height,
          preview: (value) => {
            setBaseline((previous) =>
              value ? (previous ?? measured) : undefined,
            );
            setSize(value);
          },
          resize: (value) =>
            dispatch({
              type: "resize",
              id,
              measured: baseline ?? measured,
              ...value,
            }),
          resizing: resizing === id,
          exitResize,
          editing: !locked.has(id) && editing === id && measured.has(id),
          edit: () => {
            if (!locked.has(id)) setEditing(id);
          },
          commit: (text, finished) => {
            if (legacyNodeKind(node) === "group")
              dispatch({ type: "edit", id, text });
            else editor.edit(id, text, finished);
            if (finished) setEditing(undefined);
          },
        },
      };
    });
  const snapshotDialog = useRef<HTMLDialogElement>(null);
  const [snapshots, setSnapshots] = useState<
    { id: string; time: number; count: number }[] | null
  >([]);
  const target = notes.find((node) => node.id === menu?.nodeId);
  const group = target?.data.group;
  const canGroup =
    target &&
    !group &&
    source.every((n) => !selected.has(n.id) || (!n.group && !n.groupId));
  const options: { label: string; run: () => void }[] = [];
  function option(c: string, e: string, run: () => void) {
    options.push({ label: zh ? c : e, run });
  }
  const picked = notes.filter((n) => selected.has(n.id));
  const byId = new Map(source.map((n) => [n.id, n]));
  const owner = byId.get(picked[0]?.id)?.groupId;
  const parent = owner ? byId.get(owner)?.group : undefined;
  const canArrange =
    picked.length >= 2 &&
    picked.length === selected.size &&
    picked.every(
      (n) =>
        !locked.has(n.id) && !n.data.group && byId.get(n.id)?.groupId === owner,
    ) &&
    (!parent ||
      (parent.kind === "container" &&
        (!parent.layout || parent.layout === "free")));
  const protectedNode = !!target && locked.has(target.id);
  if (canGroup && picked.every((n) => !locked.has(n.id))) {
    option("创建容器组", "Create container", () => createGroup("container"));
  }
  if (target && canArrange) {
    for (const [action, cn, en] of [
      ["left", "左对齐", "Left"],
      ["center", "水平居中", "Center X"],
      ["right", "右对齐", "Right"],
      ["top", "顶对齐", "Top"],
      ["middle", "垂直居中", "Center Y"],
      ["bottom", "底对齐", "Bottom"],
      ["spaceX", "水平分布", "Space X"],
      ["spaceY", "垂直分布", "Space Y"],
      ["width", "等宽", "Same width"],
      ["height", "等高", "Same height"],
      ["size", "等尺寸", "Same size"],
      ["grid", "网格", "Grid"],
    ] as const) {
      if (action.startsWith("space") && picked.length < 3) continue;
      option(cn, en, () =>
        dispatch({ type: "arrange", action, ids: selected, measured }),
      );
    }
  }
  if (target) {
    const ids = selected.has(target.id) ? selected : new Set([target.id]);
    const root = byId.get(target.id)?.groupId;
    if (protectedNode) {
      option("解锁", "Unlock", () =>
        dispatch({
          type: "layer",
          action: "unlock",
          ids: root && locked.has(root) ? new Set([root, target.id]) : ids,
        }),
      );
    } else
      for (const [action, cn, en] of [
        ["front", "置顶", "Bring to front"],
        ["raise", "上移一层", "Bring forward"],
        ["lower", "下移一层", "Send backward"],
        ["back", "置底", "Send to back"],
        ["lock", "锁定", "Lock"],
        ["hide", "隐藏", "Hide"],
      ] as const)
        option(cn, en, () => {
          dispatch({ type: "layer", action, ids });
          if (action === "hide" || action === "lock") setSelected(new Set());
        });
  } else if (menu) {
    option("历史快照", "Version history", async () => {
      const result = await window.workspace.snapshots(
        session.document.canvasId,
      );
      setSnapshots(result.ok ? result.value : null);
      snapshotDialog.current?.showModal();
    });
    if (locked.size)
      option("全部解锁", "Unlock all", () =>
        dispatch({ type: "layer", action: "unlock", ids: locked }),
      );
    if (hidden.size)
      option("全部显示", "Show all", () =>
        dispatch({ type: "layer", action: "show", ids: hidden }),
      );
    for (const n of source)
      if (n.hidden)
        option(
          "显示 · " + (n.text.slice(0, 18) || n.id),
          "Show · " + (n.text.slice(0, 18) || n.id),
          () =>
            dispatch({ type: "layer", action: "show", ids: new Set([n.id]) }),
        );
  }
  if (target && group && !protectedNode) {
    const id = target.id;
    function configure(patch: Partial<Omit<Group, "kind">>) {
      exitResize();
      setSelected(new Set([id]));
      dispatch({ type: "configure", id, patch, measured });
    }
    if (group.kind === "container") {
      option("重命名", "Rename", () => setEditing(id));
      for (const [layout, cn, en] of [
        ["free", "自由布局", "Free layout"],
        ["vertical", "纵向排列", "Vertical"],
        ["horizontal", "横向排列", "Horizontal"],
        ["grid", "网格排列", "Grid"],
      ] as const) {
        const active = (group.layout ?? "free") === layout;
        const mark = active ? "✓ " : "";
        option(mark + cn, mark + en, () => {
          if (!active) configure({ layout });
        });
      }
      const tinted = group.background === "tinted",
        solid = group.border === "solid";
      option(
        tinted ? "透明背景" : "主题背景",
        tinted ? "Clear background" : "Tint background",
        () => configure({ background: tinted ? "clear" : "tinted" }),
      );
      option(
        solid ? "虚线边框" : "实线边框",
        solid ? "Dashed border" : "Solid border",
        () => configure({ border: solid ? "dashed" : "solid" }),
      );
      option(
        group.collapsed ? "展开" : "折叠",
        group.collapsed ? "Expand" : "Collapse",
        () => configure({ collapsed: !group.collapsed }),
      );
      option("聚焦", "Focus", () => {
        setSelected(new Set([id]));
        void flow.fitView({ nodes: [{ id }], padding: 0.15, maxZoom: 1.5 });
      });
    }
    option("解组", "Ungroup", () => {
      dispatch({ type: "ungroup", id });
      setSelected(
        new Set(source.filter((n) => n.groupId === id).map((n) => n.id)),
      );
    });
  }
  return (
    <>
      <Transfers
        targets={history.current.nodes.filter(
          (n) =>
            !hidden.has(n.id) &&
            !locked.has(n.id) &&
            n.app?.version === 1 &&
            appEnabled(applicationFor(n.app) ?? applications[0], preferences),
        )}
        append={(id, value) => {
          const note = history.current.nodes.find(
            (n) =>
              n.id === id && n.app?.type === "notes" && n.app.version === 1,
          );
          if (
            !note ||
            locked.has(id) ||
            hidden.has(id) ||
            !preferences.notesEnabled
          )
            return false;
          dispatch({
            type: "edit",
            id,
            text: note.text + (note.text ? "\n\n" : "") + value,
          });
          return true;
        }}
      >
        <ReactFlow<CanvasNode>
          snapToGrid={false}
          snapGrid={[22, 22]}
          paneDragThreshold={3}
          onPointerDownCapture={(event) => {
            drag.current = undefined;
            if (
              resizing &&
              event.target instanceof Element &&
              event.target.matches(".react-flow__pane")
            )
              exitResize();
            panned.current = false;
          }}
          onMoveStart={() => {
            panned.current = true;
          }}
          onSelectionContextMenu={(event, nodes) => {
            event.preventDefault();
            event.stopPropagation();
            if (!nodes.length) return;
            setSelected(new Set(nodes.map((n) => n.id)));
            setMenu({
              point: { x: event.clientX, y: event.clientY },
              nodeId: nodes[0].id,
            });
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
          elevateNodesOnSelect={false}
          nodes={notes}
          nodeTypes={nodeTypes}
          nodeOrigin={[0.5, 0.5]}
          defaultViewport={initial}
          onViewportChange={(viewport) => memory.move(viewport, canvasSize())}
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
              if (
                change.type === "position" &&
                change.position &&
                !locked.has(change.id)
              ) {
                positions.set(change.id, change.position);
                moving ||= !!change.dragging;
              }
            }
            // React Flow emits the entire selection again on release. Only that batch enters history.
            if (positions.size) {
              if (drag.current === "cancelled") {
                if (!moving) drag.current = undefined;
                return;
              }
              if (moving) drag.current ??= measured;
              const sizes = drag.current ?? measured;
              // Expand rigid moves before measuring bounds. Keep direct IDs first for grid anchoring.
              const expanded = new Map(positions);
              if (drag.current) {
                const moved = groupMove(source, positions, sizes, true);
                const frames = new Set<string>();
                for (const node of source) {
                  if (!positions.has(node.id)) continue;
                  if (node.group) frames.add(node.id);
                  else if (
                    node.groupId &&
                    source.some(
                      (frame) =>
                        frame.id === node.groupId &&
                        frame.group?.kind === "ordinary",
                    )
                  )
                    frames.add(node.groupId);
                }
                for (const node of moved) {
                  if (
                    frames.has(node.groupId ?? node.id) &&
                    (!node.groupId || !collapsed.has(node.groupId))
                  )
                    expanded.set(node.id, node.position);
                }
              }
              const result = drag.current
                ? alignDrag(
                    notes,
                    expanded,
                    flow.getZoom(),
                    preferences.smartGuides,
                    preferences.snap,
                  )
                : { positions, guides: {} };
              setPreview(moving ? { ...result, measured: sizes } : undefined);
              if (!moving) {
                drag.current = undefined;
                dispatch({
                  type: "move",
                  positions: result.positions,
                  measured: sizes,
                });
              }
            }
          }}
          onDoubleClickCapture={(event) => {
            if (
              tool === "select" &&
              event.target instanceof Element &&
              event.target.classList.contains("react-flow__pane")
            )
              setPicker({ x: event.clientX, y: event.clientY });
          }}
          onPaneClick={(event) => {
            if (tool !== "text" || event.button !== 0) return;
            addInstance({ x: event.clientX, y: event.clientY });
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
          proOptions={{ hideAttribution: true }}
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
          {preview && <GuideOverlay guides={preview.guides} lines={lines} />}
          <MiniMap<CanvasNode>
            pannable
            ariaLabel={zh ? "画布小地图" : "Canvas minimap"}
            style={{
              width: 174,
              height: 110,
              bottom: "calc(var(--dock-inset) + 54px)",
              right: "var(--dock-inset)",
              margin: 0,
              borderRadius: 12,
              overflow: "hidden",
              boxShadow: "var(--floating-shadow)",
            }}
            bgColor="var(--card)"
            nodeColor={(node) =>
              node.selected
                ? "var(--focus)"
                : node.data.group
                  ? "var(--dot)"
                  : "var(--muted)"
            }
            maskColor="color-mix(in srgb,var(--card) 60%,transparent)"
            maskStrokeColor="var(--focus)"
            maskStrokeWidth={2}
            onClick={(_, point) =>
              void flow.setCenter(point.x, point.y, { zoom: flow.getZoom() })
            }
          />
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
      </Transfers>
      <dialog
        ref={snapshotDialog}
        className="snapshot-dialog"
        aria-label={zh ? "历史快照" : "Version history"}
      >
        <form method="dialog">
          <button aria-label={zh ? "关闭" : "Close"}>×</button>
        </form>
        <strong>{zh ? "历史快照" : "Version history"}</strong>
        <p>
          {zh
            ? "保留最近 30 次保存前的版本。恢复将创建新画布。"
            : "Last 30 versions before saving. Restore creates a new canvas."}
        </p>
        {!snapshots ? (
          <p role="alert">{zh ? "读取失败" : "Could not load snapshots"}</p>
        ) : snapshots.length === 0 ? (
          <p>{zh ? "暂无快照" : "No snapshots yet"}</p>
        ) : (
          snapshots.map((s) => (
            <div key={s.id}>
              <span>
                {new Date(s.time).toLocaleString(zh ? "zh-CN" : "en-US")} ·{" "}
                {s.count} {zh ? "项" : "items"}
              </span>
              <button
                onClick={() => {
                  snapshotDialog.current?.close();
                  editor.navigate({ type: "recover", id: s.id, zh });
                }}
              >
                {zh ? "恢复为副本" : "Restore copy"}
              </button>
            </div>
          ))
        )}
      </dialog>
      <WorkspaceSearch
        editor={editor}
        documentState={session.document}
        select={setSelected}
        reveal={setRevealed}
      />
      {picker && (
        <AppPicker
          point={picker}
          choose={(app) => addInstance(picker, app)}
          close={() => setPicker(undefined)}
        />
      )}
      {menu && (
        <BackgroundMenu
          options={options}
          frame={
            !!target?.data.app || !!group || protectedNode || picked.length > 1
          }
          collapsed={protectedNode || picked.length > 1 || group?.collapsed}
          canPaste={hasClipboard()}
          onEditAction={(action, point) => {
            if (action === "paste")
              setPastePoint(flow.screenToFlowPosition(point));
            commands.execute(action);
          }}
          point={menu.point}
          node={
            target && {
              resize: () => {
                setSelected(new Set([target.id]));
                setResizing(target.id);
              },
              resetSize:
                target.data.width || target.data.height
                  ? () => {
                      exitResize();
                      target.data.resize();
                    }
                  : undefined,
            }
          }
          primary={() =>
            menu.nodeId ? setEditing(menu.nodeId) : setPicker(menu.point)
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
    <NoteSettings.Provider
      value={{
        workspaceLines: props.session.workspaceLines,
        setWorkspaceLines: (value) =>
          props.editor.navigate({
            type: "workspaceLines",
            workspaceId: props.session.document.workspaceId,
            previous: props.session.workspaceLines ?? null,
            value,
          }),
        setNoteLines: (id, value) =>
          props.editor.dispatch({ type: "noteLines", id, value }),
      }}
    >
      <ReactFlowProvider>
        <CanvasView {...props} />
      </ReactFlowProvider>
    </NoteSettings.Provider>
  );
}
