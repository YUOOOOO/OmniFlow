import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { WindowControls } from "../window-controls";
import { Workspace } from "./Workspace";
import "./window.css";

declare global {
  interface Window {
    windowControls: WindowControls;
  }
}

import { PreferenceProvider, usePreferences } from "./preferences";

function useWindowLabels() {
  return usePreferences().zh
    ? { minimize: "最小化", maximize: "最大化", restore: "还原", close: "关闭" }
    : {
        minimize: "Minimize",
        maximize: "Maximize",
        restore: "Restore",
        close: "Close",
      };
}
const paths = {
  minimize: "M3 8.5h10",
  maximize: "M3.5 3.5h9v9h-9z",
  restore: "M3.5 5.5h7v7h-7z M5.5 5.5v-2h7v7h-2",
  close: "M3.5 3.5l9 9m0-9-9 9",
};

function WindowHeader() {
  const labels = useWindowLabels();
  const [maximized, setMaximized] = useState(false);
  const controls = window.windowControls;
  useEffect(() => controls.onMaximized(setMaximized), [controls]);
  const buttons = [
    ["minimize", controls.minimize],
    [maximized ? "restore" : "maximize", controls.toggleMaximize],
    ["close", controls.close],
  ] as const;
  return (
    <header>
      {buttons.map(([icon, action]) => (
        <button
          key={icon === "restore" ? "maximize" : icon}
          type="button"
          className={icon}
          title={labels[icon]}
          aria-label={labels[icon]}
          onClick={() => action()}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeLinejoin="round"
          >
            <path d={paths[icon]} />
          </svg>
        </button>
      ))}
    </header>
  );
}

const root = document.getElementById("root");
if (!root) throw new Error("Missing application root");
createRoot(root).render(
  <PreferenceProvider>
    <WindowHeader />
    <Workspace />
    <h1>OmniFlow</h1>
  </PreferenceProvider>,
);
