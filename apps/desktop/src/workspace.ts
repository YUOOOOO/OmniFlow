import type { TextHistory } from "@omniflow/core";

export const patterns = ["dots", "grid", "solid"] as const;
export type Pattern = (typeof patterns)[number];
export type Defaults = { zh: boolean; background: Pattern };
export type Navigation =
  | ({ type: "start" | "create" | "newCanvas" } & Defaults)
  | { type: "open" }
  | { type: "workspace"; id: string }
  | { type: "canvas"; id: string };
export type DocumentState = {
  workspaceId: string;
  canvasId: string;
  revision: number;
  history: TextHistory;
  background: Pattern;
};
export type Session = {
  workspaces: { id: string; name: string; isDefault: boolean }[];
  canvases: { id: string; name: string }[];
  document: DocumentState;
  fallback: boolean;
};
export type Failure = "invalid" | "version" | "conflict" | "storage" | "exists";
export type Result<T> = { ok: true; value: T } | { ok: false; error: Failure };
export interface WorkspaceBridge {
  navigate(request: Navigation): Promise<Result<Session | null>>;
  save(document: DocumentState): Promise<Result<number>>;
  onClose(request: (token: string) => void): () => void;
  finishClose(token: string, saved: boolean): void;
}
