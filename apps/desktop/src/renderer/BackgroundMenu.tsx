import { useLayoutEffect, useRef } from "react";
import type { Point } from "@omniflow/core";
import {
  patterns,
  usePatternLabels,
  usePreferences,
  type Pattern,
} from "./preferences";

type EditAction = "copy" | "cut" | "paste" | "delete";
export type MenuIntegration = {
  onEditAction?: (action: EditAction, point: Point) => void;
  canPaste?: boolean;
};

export function BackgroundMenu({
  node,
  options,
  frame,
  collapsed,
  primary,
  selectAll,
  reset,
  onEditAction,
  canPaste,
  point,
  pattern,
  choose,
  close,
}: MenuIntegration & {
  options: { label: string; run: () => void }[];
  frame: boolean;
  collapsed?: boolean;
  node: { resize: () => void; resetSize: (() => void) | undefined } | undefined;
  primary: () => void;
  selectAll: () => void;
  reset: () => void;
  point: Point;
  pattern: Pattern;
  choose: (value: Pattern) => void;
  close: () => void;
}) {
  const { zh } = usePreferences();
  const labels = usePatternLabels();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current!;
    menu.showPopover();
    const place = () => {
      menu.style.left =
        Math.max(
          6,
          Math.min(point.x, window.innerWidth - menu.offsetWidth - 6),
        ) + "px";
      menu.style.top =
        Math.max(
          36,
          Math.min(point.y, window.innerHeight - menu.offsetHeight - 6),
        ) + "px";
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(menu);
    window.addEventListener("resize", place);
    menu.querySelector("button")?.focus();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      menu.hidePopover();
    };
  }, [point]);
  const action = (label: string, run: (() => void) | undefined) => (
    <button
      disabled={!run}
      onClick={() => {
        close();
        run?.();
      }}
    >
      {label}
    </button>
  );
  const edit = (id: EditAction, label: string) =>
    onEditAction && action(label, () => onEditAction(id, point));
  return (
    <div
      popover="auto"
      role="group"
      aria-label={
        node ? (zh ? "节点菜单" : "Node menu") : zh ? "画布菜单" : "Canvas menu"
      }
      className={
        node ? "context-menu node-menu" : "context-menu background-menu"
      }
      ref={ref}
      onToggle={(event) => {
        if (event.newState === "closed") close();
      }}
    >
      {options.map((o, index) => (
        <button
          key={index + o.label}
          onClick={() => {
            close();
            o.run();
          }}
        >
          {o.label}
        </button>
      ))}
      {!frame &&
        action(
          node ? (zh ? "编辑文本" : "Edit text") : zh ? "添加节点" : "Add node",
          primary,
        )}
      {node && !collapsed && action(zh ? "调整尺寸" : "Resize", node.resize)}
      {node &&
        !frame &&
        action(zh ? "恢复默认尺寸" : "Reset size", node.resetSize)}
      {node && edit("copy", zh ? "复制" : "Copy")}
      {node && edit("cut", zh ? "剪切" : "Cut")}
      {canPaste && edit("paste", zh ? "粘贴" : "Paste")}
      {node && edit("delete", zh ? "删除" : "Delete")}
      {action(zh ? "全选" : "Select all", selectAll)}
      {action(zh ? "复位视图" : "Reset view", reset)}
      {!node && (
        <>
          <strong id="background-title">
            {zh ? "画布背景" : "Canvas background"}
          </strong>
          {patterns.map((value) => (
            <button
              key={value}
              aria-pressed={value === pattern}
              onClick={() => {
                choose(value);
                close();
              }}
            >
              <span aria-hidden="true" className={`swatch ${value}`} />
              {labels[value]}
            </button>
          ))}
        </>
      )}
    </div>
  );
}
