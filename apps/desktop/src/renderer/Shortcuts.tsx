import { useState, type KeyboardEvent } from "react";
import {
  displayShortcut,
  normalizeShortcut,
  shortcutFromKey,
  type BindingConflict,
  type BoundCommand,
} from "@omniflow/core";
import { commands, useCommands } from "./commands";
import { usePreferences } from "./preferences";
import "./shortcuts.css";

const groups = {
  tools: { zh: "工具", en: "Tools" },
  edit: { zh: "编辑", en: "Editing" },
  view: { zh: "视图", en: "View" },
  app: { zh: "应用", en: "Application" },
  plugins: { zh: "插件", en: "Plugins" },
};

function matches(item: BoundCommand, query: string) {
  const category = groups[item.category];
  const term = query.toLowerCase().trim();
  const keyQuery =
    normalizeShortcut(term) ?? term.replace(/\s/g, "").toUpperCase();
  return (
    [item.name.zh, item.name.en, category.zh, category.en].some((label) =>
      label.toLowerCase().includes(term),
    ) ||
    item.keys.some((key) => key.toUpperCase().includes(keyQuery.toUpperCase()))
  );
}

function BindingRow({ item }: { item: BoundCommand }) {
  const { zh } = usePreferences();
  const name = zh ? item.name.zh : item.name.en;
  const [recording, setRecording] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [draft, setPending] = useState<{
    item: BoundCommand;
    target: string[] | null;
    conflicts: BindingConflict[];
  }>();
  const pending = draft?.item === item ? draft : undefined;
  const cancel = zh ? "取消" : "Cancel";
  const clear = zh ? "清除" : "Clear";
  const reset = zh ? "恢复默认" : "Reset";
  function change(target: string[] | null, confirmed?: BindingConflict[]) {
    const conflicts = commands.change(item.id, target, confirmed);
    setRecording(false);
    setPending(conflicts.length ? { item, target, conflicts } : undefined);
  }
  function record(event: KeyboardEvent<HTMLButtonElement>) {
    if (!recording || event.key === "Tab") return;
    event.preventDefault();
    if (
      event.repeat ||
      event.nativeEvent.isComposing ||
      event.keyCode === 229 ||
      ["Control", "Shift", "Alt", "Meta"].includes(event.key)
    )
      return;
    if (event.key === "Escape") {
      setRecording(false);
      return;
    }
    const key = shortcutFromKey(event.nativeEvent);
    if (key && !event.getModifierState("AltGraph")) change([key]);
    else setInvalid(true);
  }
  return (
    <div
      className="binding"
      role="group"
      aria-label={name}
      onKeyDown={(event) => {
        if (
          pending &&
          event.key === "Escape" &&
          !event.nativeEvent.isComposing
        ) {
          event.preventDefault();
          setPending(undefined);
        }
      }}
    >
      <span>{name}</span>
      {pending ? (
        <div className="binding-conflict" role="alert">
          {pending.conflicts.map(({ key, owner }) => (
            <span key={key}>
              {zh
                ? `${displayShortcut(key)} 已用于“${owner.name.zh}”。替换为“${name}”？`
                : `${displayShortcut(key)} is assigned to ${owner.name.en}. Replace with ${name}?`}
            </span>
          ))}
          <button autoFocus onClick={() => setPending(undefined)}>
            {cancel}
          </button>
          <button onClick={() => change(pending.target, pending.conflicts)}>
            {zh ? "替换" : "Replace"}
          </button>
        </div>
      ) : (
        <>
          <button
            className="binding-key"
            aria-label={`${zh ? "录制" : "Record"} ${name}`}
            aria-pressed={recording}
            onClick={(event) => {
              event.currentTarget.focus();
              setInvalid(false);
              setRecording(!recording);
            }}
            onBlur={() => setRecording(false)}
            onKeyDown={record}
          >
            {recording
              ? zh
                ? "请按组合键 · Esc 取消"
                : "Press keys · Esc to cancel"
              : item.keys.length
                ? item.keys.map((key) => (
                    <kbd key={key}>{displayShortcut(key)}</kbd>
                  ))
                : zh
                  ? "未绑定"
                  : "Unbound"}
          </button>
          <button
            disabled={!item.keys.length}
            aria-label={`${clear} ${name}`}
            onClick={() => change([])}
          >
            {clear}
          </button>
          <button aria-label={`${reset} ${name}`} onClick={() => change(null)}>
            {reset}
          </button>
          {recording && invalid && (
            <span role="status">
              {zh
                ? "请选择字母、数字、标点或功能键"
                : "Use a letter, digit, punctuation or function key"}
            </span>
          )}
        </>
      )}
    </div>
  );
}

export function Shortcuts() {
  const { zh } = usePreferences();
  const { items } = useCommands();
  const [filter, setFilter] = useState("");
  const [query, setQuery] = useState("");
  const search = zh
    ? "搜索名称、分类或组合键"
    : "Search names, categories or keys";
  const categories = Object.entries(groups).filter(([id]) =>
    items.some((item) => item.category === id),
  );
  const activeFilter = categories.some(([id]) => id === filter) ? filter : "";
  const results = items.filter(
    (item) =>
      (!activeFilter || item.category === activeFilter) && matches(item, query),
  );
  return (
    <div className="shortcuts">
      <div className="shortcut-filters">
        <input
          type="search"
          aria-label={search}
          placeholder={search}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          aria-label={zh ? "快捷键分类" : "Shortcut category"}
          value={activeFilter}
          onChange={(event) => setFilter(event.target.value)}
        >
          <option value="">{zh ? "全部分类" : "All categories"}</option>
          {categories.map(([id, label]) => (
            <option key={id} value={id}>
              {zh ? label.zh : label.en}
            </option>
          ))}
        </select>
      </div>
      <p>
        {zh
          ? "点击键位重新录制，替换该命令的所有组合键。"
          : "Click a binding to record a new shortcut for the entire command."}
      </p>
      {!results.length && (
        <p role="status">{zh ? "没有匹配的快捷键" : "No matching shortcuts"}</p>
      )}
      {categories.map(([id, label]) => {
        const rows = results.filter((item) => item.category === id);
        return rows.length ? (
          <div key={id}>
            <h4>{zh ? label.zh : label.en}</h4>
            {rows.map((item) => (
              <BindingRow item={item} key={item.id} />
            ))}
          </div>
        ) : null;
      })}
    </div>
  );
}
