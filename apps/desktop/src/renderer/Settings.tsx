import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AppCenter } from "./Applications";
import { version } from "../../package.json";
import {
  defaults,
  patterns,
  usePatternLabels,
  usePreferences,
} from "./preferences";
import { Shortcuts } from "./Shortcuts";
import { commands, useCommands } from "./commands";
import "./settings.css";

import type { UpdateBridge, UpdateState } from "../updates";
declare global {
  interface Window {
    updates: UpdateBridge;
  }
}
function UpdatePanel() {
  const { zh } = usePreferences();
  const [state, set] = useState<UpdateState>({ phase: "idle" });
  useLayoutEffect(() => {
    let alive = true;
    const off = window.updates.subscribe((next) => {
      alive = false;
      set(next);
    });
    void window.updates.action("status").then((next) => {
      if (alive) set(next);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  const labels = {
    idle: ["检查更新", "Check for updates"],
    unsupported: [
      "请使用 Windows 安装版更新",
      "Updates require the Windows installer",
    ],
    checking: ["正在检查…", "Checking…"],
    latest: ["已是最新版本", "Up to date"],
    available: ["下载更新", "Download update"],
    downloading: ["正在下载", "Downloading"],
    ready: ["重启并安装", "Restart and install"],
    saving: ["正在保存…", "Saving…"],
    error: ["更新失败，点击重试", "Update failed, retry"],
  };
  const action =
    state.phase === "available"
      ? "download"
      : state.phase === "ready"
        ? "install"
        : "check";
  const message = [
    labels[state.phase][zh ? 0 : 1],
    state.version,
    state.phase === "downloading" ? state.percent + "%" : "",
  ].join(" ");
  return (
    <SettingRow label={zh ? "软件更新" : "Software update"}>
      <button
        style={{ width: "auto", height: "auto", padding: 8 }}
        disabled={["unsupported", "checking", "saving", "downloading"].includes(
          state.phase,
        )}
        onClick={() => void window.updates.action(action)}
      >
        {message}
      </button>
    </SettingRow>
  );
}
const categories = [
  "general",
  "appearance",
  "canvas",
  "operation",
  "shortcuts",
  "apps",
  "about",
] as const;
type Category = (typeof categories)[number];
const icons: Record<Category, string> = {
  shortcuts:
    "M2 5h20v14H2zM5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M8 15h8",
  general:
    "M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Zm7 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z",
  appearance: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 0v18m3-17v16m3-14v12",
  canvas: "M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z",
  operation: "M4 3.5 20.5 11l-7 2.3L11 20.5Z",
  apps: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17 14v7m-3-3.5h6",
  about: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 8v5m0-9v.5",
};
function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="setting-row" role="group" aria-label={label}>
      <div>
        <b>{label}</b>
        {hint && <p>{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Choices<T extends string>({
  values,
  labels,
  selected,
  change,
  preview,
}: {
  values: readonly T[];
  labels: Record<T, string>;
  selected: T;
  change: (value: T) => void;
  preview?: boolean;
}) {
  return (
    <div className="choices">
      {values.map((value) => (
        <button
          key={value}
          aria-pressed={selected === value}
          onClick={() => change(value)}
        >
          {preview && <span aria-hidden="true" className={`swatch ${value}`} />}
          {labels[value]}
        </button>
      ))}
    </div>
  );
}

function CategoryContent({ category }: { category: Category }) {
  const { preferences, update, zh } = usePreferences();
  const backgrounds = usePatternLabels();
  switch (category) {
    case "general":
      return (
        <SettingRow
          label={zh ? "界面语言" : "Language"}
          hint={
            zh
              ? "切换语言会保留画布名称和文本。"
              : "Canvas names and text stay unchanged."
          }
        >
          <Choices
            values={["zh-CN", "en"] as const}
            labels={{ "zh-CN": "简体中文", en: "English" }}
            selected={preferences.language}
            change={(language) => update({ language })}
          />
        </SettingRow>
      );
    case "appearance":
      return (
        <>
          <SettingRow
            label={zh ? "主题" : "Theme"}
            hint={
              zh
                ? "跟随系统时，外观会随设备切换。"
                : "System follows your device’s color scheme."
            }
          >
            <Choices
              values={["light", "dark", "system"] as const}
              labels={
                zh
                  ? { light: "浅色", dark: "深色", system: "跟随系统" }
                  : { light: "Light", dark: "Dark", system: "System" }
              }
              selected={preferences.theme}
              change={(theme) => update({ theme })}
            />
          </SettingRow>
          <SettingRow label={zh ? "主题色" : "Accent"}>
            <Choices
              values={["blue", "green", "purple"] as const}
              labels={
                zh
                  ? { blue: "蓝", green: "绿", purple: "紫" }
                  : { blue: "Blue", green: "Green", purple: "Purple" }
              }
              selected={preferences.accent}
              change={(accent) => update({ accent })}
            />
          </SettingRow>
          <SettingRow label={zh ? "画布底色" : "Canvas color"}>
            <Choices
              values={["default", "warm", "cool"] as const}
              labels={
                zh
                  ? { default: "默认", warm: "暖色", cool: "冷色" }
                  : { default: "Default", warm: "Warm", cool: "Cool" }
              }
              selected={preferences.paper}
              change={(paper) => update({ paper })}
            />
          </SettingRow>
          <SettingRow label={zh ? "卡片样式" : "Card style"}>
            <Choices
              values={["round", "flat", "tint"] as const}
              labels={
                zh
                  ? { round: "圆角", flat: "扁平", tint: "淡彩" }
                  : { round: "Round", flat: "Flat", tint: "Tint" }
              }
              selected={preferences.cardStyle}
              change={(cardStyle) => update({ cardStyle })}
            />
          </SettingRow>
          <SettingRow label={zh ? "界面密度" : "Density"}>
            <Choices
              values={["normal", "compact"] as const}
              labels={
                zh
                  ? { normal: "标准", compact: "紧凑" }
                  : { normal: "Normal", compact: "Compact" }
              }
              selected={preferences.density}
              change={(density) => update({ density })}
            />
          </SettingRow>
        </>
      );
    case "canvas":
      return (
        <>
          <SettingRow
            label={zh ? "默认背景" : "Default background"}
            hint={
              zh
                ? "仅用于新画布。右键点击空白处可更改当前背景。"
                : "For new canvases. Right-click empty space to change this canvas."
            }
          >
            <Choices
              values={patterns}
              labels={backgrounds}
              selected={preferences.background}
              change={(background) => update({ background })}
              preview
            />
          </SettingRow>
          <SettingRow
            label={zh ? "网格吸附" : "Snap to grid"}
            hint={
              zh
                ? "拖动节点时按 22 像素间距对齐。"
                : "Align dragged nodes to a 22 px grid."
            }
          >
            <button
              className="setting-switch"
              role="switch"
              aria-label={zh ? "网格吸附" : "Snap to grid"}
              aria-checked={preferences.snap}
              onClick={() => update({ snap: !preferences.snap })}
            />
          </SettingRow>
          <SettingRow
            label={zh ? "智能吸附" : "Smart guides"}
            hint={
              zh
                ? "拖动时对齐节点边缘和中心，优先于网格。"
                : "Align edges and centers before snapping to grid."
            }
          >
            <button
              className="setting-switch"
              role="switch"
              aria-label={zh ? "智能吸附" : "Smart guides"}
              aria-checked={preferences.smartGuides}
              onClick={() => update({ smartGuides: !preferences.smartGuides })}
            />
          </SettingRow>
        </>
      );
    case "operation":
      return (
        <SettingRow
          label={zh ? "框选范围" : "Box selection"}
          hint={
            zh
              ? "部分框选只需碰到节点，完全框选需包住整个节点。"
              : "Partial selects intersecting nodes. Full requires the entire node to be inside."
          }
        >
          <Choices
            values={["partial", "full"] as const}
            labels={
              zh
                ? { partial: "部分框选", full: "完全框选" }
                : { partial: "Partial", full: "Full" }
            }
            selected={preferences.selection}
            change={(selection) => update({ selection })}
          />
        </SettingRow>
      );
    case "shortcuts":
      return <Shortcuts />;
    case "apps":
      return <AppCenter />;
    case "about":
      return (
        <>
          <SettingRow
            label="OmniFlow"
            hint={zh ? "本地优先的无限画布" : "A local-first infinite canvas"}
          >
            <span className="version">
              {zh ? "版本" : "Version"} {version}
            </span>
          </SettingRow>
          <UpdatePanel />
        </>
      );
  }
}

export function Settings({
  onClose,
  shortcuts,
}: {
  onClose: () => void;
  shortcuts: boolean;
}) {
  const { zh, update, saveFailed } = usePreferences();
  const { saveFailed: shortcutError } = useCommands();
  const [category, setCategory] = useState<Category>(
    shortcuts ? "shortcuts" : "general",
  );
  const ref = useRef<HTMLDialogElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const labels = zh
    ? {
        general: "常规",
        appearance: "外观",
        canvas: "画布",
        operation: "操作",
        shortcuts: zh ? "快捷键" : "Shortcuts",
        apps: "应用中心",
        about: "关于",
      }
    : {
        general: "General",
        appearance: "Appearance",
        canvas: "Canvas",
        operation: "Interaction",
        shortcuts: zh ? "快捷键" : "Shortcuts",
        apps: "App Center",
        about: "About",
      };
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="settings-dialog"
      aria-labelledby="settings-title"
      onCancel={onClose}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <div
        className="settings-top"
        onPointerDown={(event) => {
          if (
            event.button !== 0 ||
            !event.isPrimary ||
            drag.current ||
            (event.target !== event.currentTarget &&
              !(event.target instanceof HTMLHeadingElement))
          )
            return;
          const rect = ref.current!.getBoundingClientRect();
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId,
            x: event.clientX - rect.left,
            y: event.clientY - rect.top,
          };
        }}
        onPointerMove={(event) => {
          const start = drag.current;
          if (start?.id !== event.pointerId) return;
          const style = ref.current!.style;
          style.setProperty("--panel-x", `${event.clientX - start.x}px`);
          style.setProperty("--panel-y", `${event.clientY - start.y}px`);
        }}
        onLostPointerCapture={(event) => {
          if (drag.current?.id === event.pointerId) drag.current = null;
        }}
      >
        <h2 id="settings-title">{zh ? "系统设置" : "Settings"}</h2>
        <button
          aria-label={zh ? "关闭设置" : "Close settings"}
          onClick={onClose}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M3 3l10 10M3 13 13 3" />
          </svg>
        </button>
      </div>
      <nav aria-label={zh ? "设置分类" : "Settings categories"}>
        {categories.map((value) => (
          <button
            key={value}
            aria-current={category === value ? "page" : undefined}
            onClick={() => setCategory(value)}
          >
            <svg
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={icons[value]} />
            </svg>
            {labels[value]}
          </button>
        ))}
      </nav>
      <section key={category}>
        <h3>{labels[category]}</h3>
        <CategoryContent category={category} />
      </section>
      <div className="settings-foot">
        <span role="status">
          {saveFailed || shortcutError
            ? zh
              ? "保存失败，更改仅本次有效"
              : "Save failed. Changes apply to this session only."
            : zh
              ? "偏好自动保存在本机"
              : "Preferences save on this device"}
        </span>
        {category === "shortcuts" ? (
          <button onClick={() => commands.resetAll()}>
            {zh ? "恢复全部快捷键" : "Reset all shortcuts"}
          </button>
        ) : (
          <button onClick={() => update(defaults)}>
            {zh ? "恢复默认值" : "Restore defaults"}
          </button>
        )}
      </div>
    </dialog>,
    document.body,
  );
}
