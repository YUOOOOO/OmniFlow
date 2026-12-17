import { Destination, useDrop, useLinks } from "./Transfers";
import type { AppViewProps } from "./appViews";
import {
  memo,
  useDeferredValue,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { useNoteSettings, usePreferences } from "./preferences";
import "./markdown.css";

type NoteMode = "edit" | "split" | "preview";
const modes = [
  ["edit", "编辑", "Edit"],
  ["split", "分栏", "Split"],
  ["preview", "预览", "Preview"],
] as const;
const formats = [
  ["H", "标题", "Heading", "## ", ""],
  ["B", "加粗", "Bold", "**", "**"],
  ["I", "斜体", "Italic", "*", "*"],
  ["S", "删除线", "Strike", "~~", "~~"],
  ["•", "列表", "List", "- ", ""],
  ["☑", "待办", "Task", "- [ ] ", ""],
  ["❯", "引用", "Quote", "> ", ""],
  ["<>", "代码", "Code", "`", "`"],
] as const;

// Adapted from Cate MarkdownCodeBlock / MarkdownPreview (MIT, see Cate-LICENSE.txt).
function CodeBlock({ children }: { children?: ReactNode }) {
  const { zh } = usePreferences();
  const ref = useRef<HTMLPreElement>(null);
  const [state, setState] = useState<"copy" | "copied" | "failed">("copy");
  async function copy() {
    try {
      await navigator.clipboard.writeText(ref.current?.textContent ?? "");
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  const labels = {
    copy: zh ? "复制代码" : "Copy code",
    copied: zh ? "已复制" : "Copied",
    failed: zh ? "重试复制" : "Retry copy",
  };
  return (
    <div className="md-code">
      <button onClick={copy} onBlur={() => setState("copy")}>
        {labels[state]}
      </button>
      <pre ref={ref}>{children}</pre>
    </div>
  );
}
const components: Components = {
  pre: CodeBlock,
  table: ({ children }) => (
    <div className="md-table">
      <table>{children}</table>
    </div>
  ),
  a: ({ href, children }) => (
    <span className="md-link" title={href}>
      {children}
    </span>
  ),
  img: ({ alt, src }) => <span title={src}>{alt || src}</span>,
};
export const Preview = memo(function Preview({ text }: { text: string }) {
  return (
    <div className="md-preview" tabIndex={0}>
      <Markdown skipHtml remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </Markdown>
    </div>
  );
});

export default function MarkdownNote({
  id,
  instance,
  text,
  locked,
  commit,
}: AppViewProps) {
  const { workspaceLines, setNoteLines } = useNoteSettings();
  const { zh, preferences } = usePreferences();
  const [mode, setMode] = useState<NoteMode>("edit");
  const editor = useRef<HTMLTextAreaElement>(null);
  const preview = useDeferredValue(text);
  const links = useLinks();
  const incoming = links.pending.get(id);
  const drop = useDrop(id, "answer", locked || !!incoming);
  const [range, setRange] = useState({ start: 0, end: 0 });
  const selection = {
    kind: "selection" as const,
    source: id,
    start: range.start,
    text: text.slice(range.start, range.end),
  };
  function format(index: number) {
    const area = editor.current;
    if (!area || locked) return;
    const [, , , prefix, suffix] = formats[index];
    const end = area.selectionEnd;
    const start = suffix
      ? area.selectionStart
      : text.lastIndexOf("\n", area.selectionStart - 1) + 1;
    const selected = text.slice(start, end);
    const replacement = suffix
      ? prefix + selected + suffix
      : selected
          .split("\n")
          .map((line) => prefix + line)
          .join("\n");
    area.focus();
    area.setSelectionRange(start, end);
    // Chromium preserves the native undo stack for insertText.
    if (!document.execCommand("insertText", false, replacement)) {
      area.setRangeText(replacement, start, end, "end");
      commit(area.value, false);
    }
    area.setSelectionRange(
      start + prefix.length,
      start + replacement.length - suffix.length,
    );
  }
  return (
    <div
      {...drop}
      className="md-note"
      data-lines={instance.ruled ?? workspaceLines ?? preferences.noteLines}
    >
      {incoming?.kind === "answer" && (
        <div className="transfer-bar">
          <span title={incoming.text}>{incoming.text.slice(0, 50)}</span>
          <button onClick={() => links.clear(id)}>
            {zh ? "取消" : "Cancel"}
          </button>
          <button
            disabled={locked}
            onClick={() => {
              if (links.append(id, incoming.text)) links.clear(id);
            }}
          >
            {zh ? "追加到笔记" : "Append to note"}
          </button>
        </div>
      )}
      {mode !== "preview" && !locked && selection.text && (
        <div className="transfer-bar">
          <span draggable onDragStart={(e) => links.drag(e, selection)}>
            {zh ? "拖动选段" : "Drag selection"} · {selection.text.length}
          </span>
          <Destination value={selection} />
        </div>
      )}
      <div className="md-bar">
        {modes.map(([id, cn, en]) => (
          <button
            key={id}
            aria-pressed={mode === id}
            onClick={() => setMode(id)}
          >
            {zh ? cn : en}
          </button>
        ))}
        {mode !== "preview" && (
          <select
            className="note-lines"
            aria-label={zh ? "本篇横线" : "Note ruling"}
            disabled={locked}
            value={String(instance.ruled ?? "inherit")}
            onChange={(e) =>
              setNoteLines(
                id,
                e.target.value === "inherit" ? null : e.target.value === "true",
              )
            }
          >
            <option value="inherit">{zh ? "跟随默认" : "Inherit"}</option>
            <option value="true">{zh ? "有横线" : "Ruled"}</option>
            <option value="false">{zh ? "无横线" : "Plain"}</option>
          </select>
        )}
        {mode !== "preview" && !locked && (
          <div className="md-format">
            {formats.map(([icon, cn, en], index) => (
              <button
                key={en}
                title={zh ? cn : en}
                aria-label={zh ? cn : en}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => format(index)}
              >
                {icon}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="md-body">
        {mode !== "preview" && (
          <textarea
            ref={editor}
            onSelect={(e) =>
              setRange({
                start: e.currentTarget.selectionStart,
                end: e.currentTarget.selectionEnd,
              })
            }
            aria-label={zh ? "笔记内容" : "Note content"}
            placeholder={zh ? "开始写 Markdown…" : "Write Markdown…"}
            readOnly={locked}
            value={text}
            onChange={(e) => commit(e.target.value, false)}
            onBlur={(e) => commit(e.target.value, true)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.nativeEvent.isComposing) return;
              if (e.key === "Escape") {
                e.currentTarget.blur();
              }
              if (
                (e.ctrlKey || e.metaKey) &&
                !e.shiftKey &&
                !e.altKey &&
                ["b", "i"].includes(e.key.toLowerCase())
              ) {
                e.preventDefault();
                format(e.key.toLowerCase() === "b" ? 1 : 2);
              }
            }}
          />
        )}{" "}
        {mode !== "edit" && <Preview text={preview} />}
      </div>
    </div>
  );
}
