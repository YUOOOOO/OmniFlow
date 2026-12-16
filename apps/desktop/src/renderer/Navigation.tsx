import { useState, useRef, useLayoutEffect, useMemo } from "react";
import { useReactFlow } from "@xyflow/react";
import { commands, useCommands } from "./commands";
import { usePreferences } from "./preferences";
import type { Editor } from "./Workspace";
import type { SearchCanvas, DocumentState } from "../workspace";
import "./navigation.css";
const scopes = ["all", "canvas", "node", "text"] as const;
type Scope = (typeof scopes)[number];
type Hit = {
  kind: Exclude<Scope, "all">;
  canvas: string;
  node?: string;
  label: string;
  path: string;
};
function find(canvases: SearchCanvas[], term: string, scope: Scope) {
  const hits: Hit[] = [];
  const query = term.toLowerCase();
  for (const c of canvases) {
    if (
      (scope === "all" || scope === "canvas") &&
      c.name.toLowerCase().includes(query)
    )
      hits.push({ kind: "canvas", canvas: c.id, label: c.name, path: "" });
    if (scope === "canvas" || (!term && scope === "all")) continue;
    const parents = new Map(c.nodes.map((n) => [n.id, n.text]));
    for (const n of c.nodes) {
      const title = n.text.trim().split("\n", 1)[0] || n.id;
      const path = [c.name, n.groupId && parents.get(n.groupId)]
        .filter(Boolean)
        .join(" / ");
      const match =
        title.toLowerCase().includes(query) ||
        n.id.toLowerCase().includes(query);
      if ((scope === "node" || scope === "all") && match)
        hits.push({
          kind: "node",
          canvas: c.id,
          node: n.id,
          label: title,
          path,
        });
      if (scope === "node" || !term) continue;
      const lines = n.text.split("\n");
      for (const [i, line] of lines.entries()) {
        const index = line.toLowerCase().indexOf(query);
        if (index < 0 || (i === 0 && scope === "all" && match)) continue;
        hits.push({
          kind: "text",
          canvas: c.id,
          node: n.id,
          label:
            (index > 30 ? "…" : "") +
            line.slice(Math.max(0, index - 30), index + term.length + 65),
          path: path + " · " + (i + 1),
        });
      }
    }
  }
  return hits;
}
export function WorkspaceSearch({
  editor,
  documentState,
  select,
  reveal,
}: {
  editor: Editor;
  documentState: DocumentState;
  select: (ids: Set<string>) => void;
  reveal: (id?: string) => void;
}) {
  const { zh } = usePreferences();
  const flow = useReactFlow();
  const { hints } = useCommands();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<Scope>("all");
  const [active, setActive] = useState(0);
  const [others, setOthers] = useState<SearchCanvas[]>([]);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const current = documentState.history.current;
  const term = query.trim();
  const results = useMemo(
    () => find([current, ...others], term, scope),
    [current, others, term, scope],
  );
  const labels = zh
    ? { all: "全部", canvas: "画布", node: "节点", text: "文字" }
    : { all: "All", canvas: "Canvases", node: "Nodes", text: "Text" };
  const title = zh ? "搜索工作区" : "Search workspace";
  function locate(id: string) {
    const n = current.nodes.find((n) => n.id === id);
    if (!n) return;
    const parent = current.nodes.find((p) => p.id === n.groupId);
    const target =
      n.hidden || parent?.hidden ? (parent && !parent.hidden ? parent : n) : n;
    reveal(target.groupId);
    select(new Set([target.id]));
    void flow.setCenter(target.position.x, target.position.y, {
      zoom: Math.max(flow.getZoom(), 0.75),
      duration: 180,
    });
  }
  useLayoutEffect(() => {
    const target = editor.searchTarget;
    if (!target || target.canvasId !== current.id) return;
    const frame = requestAnimationFrame(() => {
      editor.searchTarget = undefined;
      locate(target.nodeId);
    });
    return () => cancelAnimationFrame(frame);
  }, [current.id, editor]);
  useLayoutEffect(() => {
    let last = 0;
    let alive = true;
    function open() {
      if (!dialog.current) return;
      dialog.current.showModal();
      input.current?.select();
      setLoading(true);
      setError(false);
      window.workspace
        .search(documentState.workspaceId)
        .then((result) => {
          if (!alive) return;
          if (result.ok) setOthers(result.value);
          else setError(true);
        })
        .catch(() => setError(true))
        .finally(() => setLoading(false));
    }
    function shift(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.isComposing ||
        dialog.current?.open ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      if (e.key !== "Shift") {
        last = 0;
        return;
      }
      if (last && e.timeStamp - last < 380) {
        open();
        last = 0;
      } else last = e.timeStamp;
    }
    window.addEventListener("keydown", shift);
    const dispose = commands.register({
      id: "canvasFind",
      name: { zh: "搜索工作区", en: "Search workspace" },
      category: "view",
      defaults: ["Ctrl+F"],
      run: open,
    });
    return () => {
      alive = false;
      dispose();
      window.removeEventListener("keydown", shift);
    };
  }, [documentState.workspaceId]);
  useLayoutEffect(() => {
    dialog.current
      ?.querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [active, results]);
  function choose(hit: Hit) {
    dialog.current?.close();
    if (hit.canvas !== current.id)
      editor.navigate({ type: "canvas", id: hit.canvas }, hit.node);
    else if (hit.node) locate(hit.node);
  }
  return (
    <>
      <button
        className="search-launch"
        {...hints("canvasFind", title)}
        onClick={() => commands.execute("canvasFind")}
      >
        {title}
      </button>
      <dialog
        className="search-dialog"
        ref={dialog}
        aria-label={title}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          e.stopPropagation();
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            if (results.length)
              setActive(
                (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
                  results.length,
              );
          }
          if (
            e.key === "Enter" &&
            e.target === input.current &&
            results[active]
          )
            choose(results[active]);
        }}
      >
        <header>
          <input
            ref={input}
            type="search"
            aria-label={title}
            placeholder={
              zh ? "搜索画布、节点或文字" : "Find canvases, nodes or text"
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
          />
          <button onClick={() => dialog.current?.close()}>Esc</button>
        </header>
        <nav>
          {scopes.map((key) => (
            <button
              key={key}
              aria-pressed={key === scope}
              onClick={() => {
                setScope(key);
                setActive(0);
                input.current?.focus();
              }}
            >
              {labels[key]}
            </button>
          ))}
          <small>{results.length}</small>
        </nav>
        {error && (
          <p role="alert">
            {zh ? "其他画布读取失败" : "Could not load other canvases"}
          </p>
        )}
        <section>
          {results.map((hit, i) => {
            const pos = hit.label.toLowerCase().indexOf(term.toLowerCase());
            return (
              <button
                key={i}
                aria-current={i === active}
                onClick={() => choose(hit)}
              >
                <small>{labels[hit.kind]}</small>
                <span>
                  {term && pos >= 0 ? (
                    <>
                      {hit.label.slice(0, pos)}
                      <mark>{hit.label.slice(pos, pos + term.length)}</mark>
                      {hit.label.slice(pos + term.length)}
                    </>
                  ) : (
                    hit.label
                  )}
                </span>
                <small>{hit.path}</small>
              </button>
            );
          })}
          {!results.length && (
            <p>{loading ? "…" : zh ? "没有匹配结果" : "No matches"}</p>
          )}
        </section>
      </dialog>
    </>
  );
}
