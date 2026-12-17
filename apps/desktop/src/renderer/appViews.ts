// Adapted from Cate client/host/views.ts (MIT, see Cate-LICENSE.txt).
import { lazy, type ComponentType } from "react";
import type { Application, AppInstance } from "@omniflow/core";
import type { Preferences } from "./preferences";
export type WindowApp = Extract<Application, { window: true }>;
export type AppViewProps = {
  spawn: (
    type: "terminal" | "git" | "notes" | "pair",
    value: string,
  ) => boolean;
  notes: readonly { id: string; text: string }[];
  id: string;
  workspaceId: string;
  canvasId: string;
  flush: () => Promise<boolean>;
  instance: AppInstance;
  text: string;
  locked: boolean;
  visible: boolean;
  focused: boolean;
  commit: (text: string, finished: boolean) => void;
};
type ViewRegistration = {
  View: ComponentType<AppViewProps>;
  enabled: (preferences: Preferences) => boolean;
  icon: string;
  title: (text: string) => string;
};
const views: Record<WindowApp["id"], ViewRegistration> = {
  git: {
    View: lazy(() => import("./GitView")),
    enabled: (p) => p.gitEnabled,
    icon: "M6 3v12m0 0a3 3 0 1 0 .1 0M6 14q12 0 12-7m0 0a2 2 0 1 0-.1 0",
    title: () => "",
  },
  files: {
    View: lazy(() => import("./FilesView")),
    enabled: (p) => p.filesEnabled,
    icon: "M3 6h7l2 3h9v11H3z",
    title: () => "",
  },
  browser: {
    View: lazy(() => import("./BrowserView")),
    enabled: (p) => p.browserEnabled,
    icon: "M3 12h18M12 3a9 9 0 1 0 .1 0M12 3q-8 9 0 18 8-9 0-18",
    title: () => "",
  },
  dsh: {
    View: lazy(() => import("./DshView")),
    enabled: (p) => p.dshEnabled,
    icon: "M12 3 3 12l9 9 9-9zM8 12h8",
    title: () => "",
  },
  terminal: {
    View: lazy(() => import("./TerminalView")),
    enabled: (preferences) => preferences.terminalEnabled,
    icon: "M4 5l7 7-7 7M13 19h7",
    title: () => "",
  },
  notes: {
    View: lazy(() => import("./MarkdownNote")),
    enabled: (preferences) => preferences.notesEnabled,
    icon: "M5 3h14v13l-5 5H5zM14 21v-5h5M9 8h6M9 12h4",
    title: (text) =>
      text
        .split("\n", 1)[0]
        .replace(/^#+\s*/, "")
        .trim()
        .slice(0, 80),
  },
};
export function appView(app: WindowApp) {
  return views[app.id];
}
export function appEnabled(app: Application, preferences: Preferences) {
  return !app.window || appView(app).enabled(preferences);
}
