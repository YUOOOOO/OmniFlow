import { useState, useLayoutEffect, useRef } from "react";
import { useReactFlow } from "@xyflow/react";
import {
  layerOrder,
  layerState,
  type TextNode,
  type TextCommand,
} from "@omniflow/core";
import { commands, useCommands } from "./commands";
import { usePreferences } from "./preferences";
import { minZoom, maxZoom } from "./zoom";
import "./navigation.css";

type Bookmark = { name: string; x: number; y: number; zoom: number };
function loadMarks(key: string): Bookmark[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (Array.isArray(data))
      return data.filter(
        (m) =>
          m &&
          typeof m.name === "string" &&
          m.name.trim() &&
          Number.isFinite(m.x) &&
          Number.isFinite(m.y) &&
          Number.isFinite(m.zoom) &&
          m.zoom >= minZoom &&
          m.zoom <= maxZoom,
      );
  } catch {
    return [];
  }
  return [];
}
function Bookmarks({ storageKey }: { storageKey: string }) {
  const { zh } = usePreferences();
  const flow = useReactFlow();
  const [marks, setMarks] = useState(() => loadMarks(storageKey));
  const [name, setName] = useState("");
  const [failed, setFailed] = useState(false);
  function save(next: Bookmark[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMarks(next);
      setFailed(false);
      return true;
    } catch {
      setFailed(true);
      return false;
    }
  }
  function move(i: number, offset: number) {
    const next = marks.slice();
    const [entry] = next.splice(i, 1);
    next.splice(i + offset, 0, entry);
    save(next);
  }
  const label = zh ? "书签名称" : "Bookmark name";
  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          const { x, y, zoom } = flow.getViewport();
          if (
            save([
              ...marks,
              {
                name: name.trim(),
                x: (window.innerWidth / 2 - x) / zoom,
                y: (window.innerHeight / 2 - y) / zoom,
                zoom,
              },
            ])
          )
            setName("");
        }}
      >
        <input
          aria-label={label}
          placeholder={label}
          maxLength={100}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button disabled={!name.trim()}>{zh ? "保存视角" : "Save view"}</button>
      </form>
      {failed && (
        <p role="alert">{zh ? "无法保存书签" : "Cannot save bookmarks"}</p>
      )}
      <div className="nav-list">
        {marks.map((m, i) => (
          <div className="nav-row" key={i}>
            <button
              className="nav-name"
              title={m.name}
              onClick={() =>
                void flow.setCenter(m.x, m.y, { zoom: m.zoom, duration: 250 })
              }
            >
              {m.name}
            </button>
            <button
              disabled={!i}
              aria-label={zh ? "上移" : "Move up"}
              onClick={() => move(i, -1)}
            >
              ↑
            </button>
            <button
              disabled={i === marks.length - 1}
              aria-label={zh ? "下移" : "Move down"}
              onClick={() => move(i, 1)}
            >
              ↓
            </button>
            <button
              aria-label={zh ? "删除书签" : "Delete bookmark"}
              onClick={() => save(marks.filter((_, j) => i !== j))}
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
type Props = {
  nodes: readonly TextNode[];
  selected: ReadonlySet<string>;
  dispatch: (command: TextCommand) => void;
  select: (ids: Set<string>) => void;
  reveal: (id?: string) => void;
  storageKey: string;
};
export function Navigation({
  nodes,
  selected,
  dispatch,
  select,
  reveal,
  storageKey,
}: Props) {
  const { zh } = usePreferences();
  const flow = useReactFlow();
  const { hints } = useCommands();
  const [page, setPage] = useState<"outline" | "marks">();
  const [query, setQuery] = useState("");
  const [current, setCurrent] = useState<string>();
  const [editing, setEditing] = useState<string>();
  const [folded, setFolded] = useState(new Set<string>());
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const title = zh ? "画布大纲" : "Outline";
  const marks = zh ? "视角书签" : "Bookmarks";
  const find = zh ? "搜索画布" : "Find on canvas";
  const { hidden, locked } = layerState(nodes);
  const ordered = layerOrder(nodes);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const term = query.trim().toLowerCase();
  const results = term
    ? ordered.filter((n) => n.text.toLowerCase().includes(term))
    : ordered.filter((n) => !n.groupId || !folded.has(n.groupId));
  const index = results.findIndex((n) => n.id === current);
  useLayoutEffect(
    () =>
      commands.register({
        id: "canvasFind",
        category: "view",
        name: { zh: "搜索画布", en: "Find on canvas" },
        defaults: ["Ctrl+F"],
        run() {
          setPage("outline");
          input.current?.select();
        },
      }),
    [],
  );
  useLayoutEffect(() => {
    if (page === "outline") input.current?.focus();
  }, [page]);
  useLayoutEffect(() => {
    list.current
      ?.querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [selected, page, current]);
  function close() {
    setPage(undefined);
    setQuery("");
    setCurrent(undefined);
    setEditing(undefined);
    reveal();
  }
  function locate(n: TextNode, focus: boolean) {
    setCurrent(n.id);
    if (hidden.has(n.id)) return;
    reveal(n.groupId);
    select(new Set([n.id]));
    if (focus) {
      const id = n.id;
      requestAnimationFrame(() => {
        const el = document.querySelector(
          '.react-flow__node[data-id="' + CSS.escape(id) + '"]',
        );
        el?.animate(
          [
            { outline: "3px solid var(--focus)", outlineOffset: "6px" },
            { outline: "0 solid transparent", outlineOffset: "16px" },
          ],
          900,
        );
      });
    }
    if (focus)
      void flow.setCenter(n.position.x, n.position.y, {
        zoom: flow.getZoom(),
        duration: 180,
      });
  }
  function step(delta: number) {
    if (!results.length) return;
    const i =
      index === -1
        ? delta === 1
          ? 0
          : results.length - 1
        : (index + delta + results.length) % results.length;
    locate(results[i], true);
  }
  return (
    <aside
      className="canvas-nav"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          if (editing) setEditing(undefined);
          else close();
        }
      }}
    >
      <div className="nav-row">
        <button
          aria-pressed={page === "outline"}
          onClick={() => setPage("outline")}
        >
          {title}
        </button>
        <button
          aria-pressed={page === "marks"}
          onClick={() => {
            close();
            setPage("marks");
          }}
        >
          {marks}
        </button>
        {page && (
          <button aria-label={zh ? "收起" : "Close"} onClick={close}>
            ×
          </button>
        )}
      </div>
      {page === "marks" && <Bookmarks storageKey={storageKey} />}
      {page === "outline" && (
        <>
          <div className="nav-row">
            <input
              type="search"
              ref={input}
              {...hints("canvasFind", find)}
              aria-label={find}
              placeholder={find}
              value={query}
              onChange={(e) => {
                const value = e.target.value;
                setQuery(value);
                setCurrent(undefined);
                const q = value.trim().toLowerCase();
                const first =
                  q && ordered.find((n) => n.text.toLowerCase().includes(q));
                if (first) locate(first, true);
                else reveal();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing && term) {
                  e.preventDefault();
                  step(e.shiftKey ? -1 : 1);
                }
              }}
            />
            {term && (
              <>
                <span aria-live="polite">
                  {index + 1}/{results.length}
                </span>
                <button
                  aria-label={zh ? "上一项" : "Previous"}
                  onClick={() => step(-1)}
                >
                  ↑
                </button>
                <button
                  aria-label={zh ? "下一项" : "Next"}
                  onClick={() => step(1)}
                >
                  ↓
                </button>
              </>
            )}
          </div>
          <div className="nav-list" ref={list}>
            {results.map((n) => {
              const active = term ? current === n.id : selected.has(n.id);
              const parent = n.groupId ? byId.get(n.groupId) : undefined;
              const text = n.text.trim() || (zh ? "空白节点" : "Empty node");
              const ids = new Set([n.id]);
              return (
                <div key={n.id} className={n.groupId ? "nav-child" : ""}>
                  <div className="nav-row" aria-current={active}>
                    {n.group && !term && (
                      <button
                        aria-label={zh ? "切换分组" : "Toggle group"}
                        aria-expanded={!folded.has(n.id)}
                        onClick={() => {
                          const next = new Set(folded);
                          if (next.has(n.id)) next.delete(n.id);
                          else next.add(n.id);
                          setFolded(next);
                        }}
                      >
                        {folded.has(n.id) ? "▸" : "▾"}
                      </button>
                    )}
                    <button
                      className="nav-name"
                      title={text}
                      onClick={() => locate(n, !!term)}
                      onDoubleClick={() => locate(n, true)}
                    >
                      {n.group
                        ? n.group.kind === "container"
                          ? "▣ "
                          : "◫ "
                        : ""}
                      {text}
                    </button>
                    <button
                      disabled={!!parent?.hidden}
                      onClick={() => {
                        dispatch({
                          type: "layer",
                          ids,
                          action: n.hidden ? "show" : "hide",
                        });
                        select(new Set());
                      }}
                    >
                      {hidden.has(n.id)
                        ? zh
                          ? "显示"
                          : "Show"
                        : zh
                          ? "隐藏"
                          : "Hide"}
                    </button>
                    <button
                      disabled={!!parent?.locked}
                      onClick={() =>
                        dispatch({
                          type: "layer",
                          ids,
                          action: n.locked ? "unlock" : "lock",
                        })
                      }
                    >
                      {locked.has(n.id)
                        ? zh
                          ? "解锁"
                          : "Unlock"
                        : zh
                          ? "锁定"
                          : "Lock"}
                    </button>
                  </div>
                  {active && (
                    <div className="nav-row">
                      {editing === n.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const value = String(
                              new FormData(e.currentTarget).get("text"),
                            );
                            if (
                              n.group &&
                              (!value.trim() || value.length > 256)
                            )
                              return;
                            dispatch({ type: "edit", id: n.id, text: value });
                            setEditing(undefined);
                          }}
                        >
                          <textarea
                            name="text"
                            aria-label={zh ? "名称或正文" : "Name or text"}
                            autoFocus
                            defaultValue={n.text}
                            maxLength={n.group ? 256 : undefined}
                          />
                          <button>{zh ? "保存" : "Save"}</button>
                        </form>
                      ) : (
                        <>
                          <button
                            disabled={locked.has(n.id)}
                            onClick={() => setEditing(n.id)}
                          >
                            {n.group
                              ? zh
                                ? "重命名"
                                : "Rename"
                              : zh
                                ? "编辑正文"
                                : "Edit text"}
                          </button>
                          <button
                            onClick={() =>
                              dispatch({ type: "layer", ids, action: "raise" })
                            }
                          >
                            {zh ? "上移一层" : "Raise"}
                          </button>
                          <button
                            onClick={() =>
                              dispatch({ type: "layer", ids, action: "lower" })
                            }
                          >
                            {zh ? "下移一层" : "Lower"}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}
