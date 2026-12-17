import {
  createContext,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";

import type { Pattern } from "../workspace";
export { patterns, type Pattern } from "../workspace";
export type Preferences = {
  gitEnabled: boolean;
  filesEnabled: boolean;
  browserEnabled: boolean;
  dshEnabled: boolean;
  terminalEnabled: boolean;
  notesEnabled: boolean;
  noteLines: boolean;
  accent: "blue" | "green" | "purple";
  paper: "default" | "warm" | "cool";
  cardStyle: "round" | "flat" | "tint";
  density: "normal" | "compact";
  language: "zh-CN" | "en";
  theme: "system" | "light" | "dark";
  background: Pattern;
  snap: boolean;
  smartGuides: boolean;
  selection: "partial" | "full";
};
export const defaults: Preferences = {
  gitEnabled: true,
  filesEnabled: true,
  browserEnabled: true,
  dshEnabled: true,
  terminalEnabled: true,
  notesEnabled: true,
  noteLines: false,
  accent: "blue",
  paper: "default",
  cardStyle: "round",
  density: "normal",
  language: "zh-CN",
  theme: "system",
  background: "dots",
  snap: false,
  smartGuides: true,
  selection: "partial",
};
const key = "omniflow.preferences.v1";
function load(): Preferences {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!data || typeof data !== "object" || Array.isArray(data))
      return defaults;
    return {
      gitEnabled: !("gitEnabled" in data && data.gitEnabled === false),
      filesEnabled: !("filesEnabled" in data && data.filesEnabled === false),
      browserEnabled: !(
        "browserEnabled" in data && data.browserEnabled === false
      ),
      dshEnabled: !("dshEnabled" in data && data.dshEnabled === false),
      terminalEnabled: !(
        "terminalEnabled" in data && data.terminalEnabled === false
      ),
      notesEnabled: !("notesEnabled" in data && data.notesEnabled === false),
      noteLines: "noteLines" in data && data.noteLines === true,
      accent:
        "accent" in data &&
        (data.accent === "green" || data.accent === "purple")
          ? data.accent
          : defaults.accent,
      paper:
        "paper" in data && (data.paper === "warm" || data.paper === "cool")
          ? data.paper
          : defaults.paper,
      cardStyle:
        "cardStyle" in data &&
        (data.cardStyle === "flat" || data.cardStyle === "tint")
          ? data.cardStyle
          : defaults.cardStyle,
      density:
        "density" in data && data.density === "compact" ? "compact" : "normal",
      language:
        "language" in data && data.language === "en" ? "en" : defaults.language,
      theme:
        "theme" in data && (data.theme === "dark" || data.theme === "light")
          ? data.theme
          : defaults.theme,
      background:
        "background" in data &&
        (data.background === "grid" || data.background === "solid")
          ? data.background
          : defaults.background,
      smartGuides: !("smartGuides" in data && data.smartGuides === false),
      snap: "snap" in data && data.snap === true,
      selection:
        "selection" in data && data.selection === "full"
          ? "full"
          : defaults.selection,
    };
  } catch {
    return defaults;
  }
}

export const NoteSettings = createContext<{
  workspaceLines?: boolean;
  setWorkspaceLines: (value: boolean | null) => void;
  setNoteLines: (id: string, value: boolean | null) => void;
} | null>(null);
export function useNoteSettings() {
  const settings = useContext(NoteSettings);
  if (!settings) throw new Error("Missing note settings");
  return settings;
}

type PreferenceState = {
  preferences: Preferences;
  zh: boolean;
  update: (patch: Partial<Preferences>) => void;
  saveFailed: boolean;
};
const Context = createContext<PreferenceState | null>(null);
export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw new Error("Missing preference provider");
  return value;
}
export function PreferenceProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(load);
  const [saveFailed, setSaveFailed] = useState(false);
  useLayoutEffect(() => {
    const { accent, paper, cardStyle, density } = preferences;
    Object.assign(document.documentElement.dataset, {
      accent,
      paper,
      cardStyle,
      density,
    });
  }, [preferences]);
  const { language, theme } = preferences;
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    const system = matchMedia("(prefers-color-scheme: dark)");
    const sync = () => {
      root.dataset.theme =
        theme === "system" ? (system.matches ? "dark" : "light") : theme;
    };
    sync();
    if (theme !== "system") return;
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }, [language, theme]);
  function update(patch: Partial<Preferences>) {
    const next = { ...preferences, ...patch };
    setPreferences(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }
  return (
    <Context.Provider
      value={{ preferences, zh: language === "zh-CN", update, saveFailed }}
    >
      {children}
    </Context.Provider>
  );
}

export function usePatternLabels() {
  const { zh } = usePreferences();
  return zh
    ? { dots: "点阵", grid: "网格", solid: "纯色" }
    : { dots: "Dots", grid: "Grid", solid: "Solid" };
}
