import { useLayoutEffect, useSyncExternalStore, type Dispatch } from "react";
import { useReactFlow } from "@xyflow/react";
import {
  CommandRegistry,
  displayShortcut,
  shortcutFromKey,
  type Command,
  type CommandRegistration,
  type TextCommand,
} from "@omniflow/core";

const storageKey = "omniflow.shortcuts.v1";
function load(): unknown {
  try {
    return JSON.parse(localStorage.getItem(storageKey) ?? "null");
  } catch {
    return null;
  }
}
let saveFailed = false;
export const commands = new CommandRegistry(load(), (overrides) => {
  try {
    localStorage.setItem(storageKey, JSON.stringify(overrides));
    saveFailed = false;
  } catch {
    saveFailed = true;
  }
});

// Pass only this capability to bundled extensions.
export const registerPluginCommand: CommandRegistration = (command) => {
  if (!command.id.includes("."))
    throw new TypeError("Expected a namespaced command ID");
  return commands.register(command);
};

export function useCommands() {
  const items = useSyncExternalStore(commands.subscribe, commands.list);
  function hints(id: string, label: string) {
    const keys = items.find((item) => item.id === id)?.keys;
    return {
      title: keys?.length
        ? `${label} (${keys.map(displayShortcut).join(" / ")})`
        : label,
      "aria-keyshortcuts": keys?.length
        ? keys.map((key) => key.replace(/^Ctrl\+/, "Control+")).join(" ")
        : undefined,
    };
  }
  return { items, hints, saveFailed };
}

export type Tool = "select" | "hand" | "text";
export type Popup = "hover" | "pinned" | "settings" | "shortcuts" | null;

export function useCanvasCommands(
  setTool: Dispatch<Tool>,
  dispatch: Dispatch<TextCommand>,
  open: Dispatch<Popup>,
  timer: { current: number | undefined },
  dragging: boolean,
) {
  const flow = useReactFlow();
  useLayoutEffect(() => {
    function show(page: "settings" | "shortcuts") {
      window.clearTimeout(timer.current);
      open(page);
    }
    const definitions: Command[] = [
      {
        id: "select",
        name: { zh: "选择", en: "Select" },
        category: "tools",
        defaults: ["V"],
        run: () => setTool("select"),
      },
      {
        id: "hand",
        name: { zh: "抓手", en: "Hand" },
        category: "tools",
        defaults: ["H"],
        run: () => setTool("hand"),
      },
      {
        id: "text",
        name: { zh: "文本", en: "Text" },
        category: "tools",
        defaults: ["T"],
        run: () => setTool("text"),
      },
      {
        id: "undo",
        name: { zh: "撤销", en: "Undo" },
        category: "edit",
        defaults: ["Ctrl+Z"],
        run: () => dispatch({ type: "undo" }),
      },
      {
        id: "redo",
        name: { zh: "重做", en: "Redo" },
        category: "edit",
        defaults: ["Ctrl+Shift+Z", "Ctrl+Y"],
        run: () => dispatch({ type: "redo" }),
      },
      {
        id: "reset",
        name: { zh: "复位视图", en: "Reset view" },
        category: "view",
        defaults: ["Ctrl+0"],
        run() {
          const selected = flow.getNodes().filter((node) => node.selected);
          void flow.fitView({
            minZoom: 1,
            maxZoom: 1,
            nodes: selected.length ? selected : undefined,
          });
        },
      },
      {
        id: "plus",
        name: { zh: "放大", en: "Zoom in" },
        category: "view",
        defaults: ["Ctrl+="],
        run: () => void flow.zoomIn(),
      },
      {
        id: "minus",
        name: { zh: "缩小", en: "Zoom out" },
        category: "view",
        defaults: ["Ctrl+-"],
        run: () => void flow.zoomOut(),
      },
      {
        id: "settings",
        name: { zh: "设置", en: "Settings" },
        category: "app",
        defaults: ["Ctrl+,"],
        run: () => show("settings"),
      },
      {
        id: "shortcuts",
        name: { zh: "快捷键速查", en: "Keyboard shortcuts" },
        category: "app",
        defaults: ["?"],
        run: () => show("shortcuts"),
      },
    ];
    const dispose = definitions.map(commands.register);
    return () => dispose.forEach((remove) => remove());
  }, [dispatch, flow, open, setTool, timer]);

  useLayoutEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        dragging ||
        event.getModifierState("AltGraph") ||
        document.querySelector(
          "dialog:modal, :popover-open, .workspace-view[inert]",
        ) ||
        event
          .composedPath()
          .some(
            (el) =>
              el instanceof HTMLElement &&
              (el.isContentEditable ||
                el.matches(
                  'input, textarea, select, [role="textbox"], .nokey',
                )),
          )
      )
        return;
      const key = shortcutFromKey(event);
      const item = key && commands.lookup(key);
      if (!item) return;
      event.preventDefault();
      if (!event.repeat) commands.execute(item.id);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dragging]);
}
