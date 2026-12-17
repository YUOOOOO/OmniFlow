// Adapted from Cate client/host/views.ts (MIT, see Cate-LICENSE.txt).
import { lazy, type ComponentType } from "react";
import type { Application, AppInstance } from "@omniflow/core";
import type { Preferences } from "./preferences";
export type WindowApp = Extract<Application, { window: true }>;
export type AppViewProps = {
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
