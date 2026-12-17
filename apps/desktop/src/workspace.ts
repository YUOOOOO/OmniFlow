import type { TextHistory } from "@omniflow/core";

export const patterns = ["dots", "grid", "solid"] as const;
export type Pattern = (typeof patterns)[number];
export type Defaults = { zh: boolean; background: Pattern };
export type Navigation =
  | {
      type: "workspaceLines";
      workspaceId: string;
      value: boolean | null;
      previous: boolean | null;
    }
  | {
      type: "renameCanvas";
      workspaceId: string;
      id: string;
      previous: string;
      name: string;
    }
  | ({ type: "start" | "create" | "newCanvas" } & Defaults)
  | { type: "recover"; id: string; zh: boolean }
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
  workspaceLines?: boolean;
  workspaces: { id: string; name: string; isDefault: boolean }[];
  canvases: { id: string; name: string }[];
  document: DocumentState;
  fallback: boolean;
};
export type Failure = "invalid" | "version" | "conflict" | "storage" | "exists";
export type Result<T> = { ok: true; value: T } | { ok: false; error: Failure };
export type SearchCanvas = {
  id: string;
  name: string;
  nodes: readonly Pick<
    import("@omniflow/core").TextNode,
    "id" | "text" | "groupId"
  >[];
};
export type TerminalTarget = {
  workspaceId: string;
  canvasId: string;
  id: string;
};
export type TerminalRequest = TerminalTarget &
  (
    | { action: "attach" | "start" | "stop"; directory?: string }
    | { action: "write"; data: string }
    | { action: "resize"; cols: number; rows: number }
  );
export type TerminalState = {
  running: boolean;
  output: string;
  offset: number;
};
export type TerminalEvent = TerminalTarget & TerminalState;
export type GitAction =
  | "history"
  | "show"
  | "createBranch"
  | "status"
  | "stage"
  | "unstage"
  | "diff"
  | "cached"
  | "commit"
  | "pull"
  | "push"
  | "switch";
export type GitState = {
  branch: string;
  branches: string[];
  history?: { hash: string; subject: string; author: string; date: string }[];
  changes: { path: string; status: string }[];
  diff: string;
};
export type DshState = {
  prompt?: string;
  previous?: { prompt: string; answer: string }[];
  status:
    | "idle"
    | "running"
    | "done"
    | "stopped"
    | "missing"
    | "failed"
    | "incompatible"
    | "interrupted";
  session: string;
  path: string;
  role: string;
  output: string;
  step: number;
};
export type Attachment =
  | { kind: "selection"; source: string; start: number; text: string }
  | { kind: "file"; source: string; path: string; text: string };
export type DshRequest = TerminalTarget &
  (
    | { action: "state" | "stop" }
    | {
        action: "start";
        role: string;
        path: string;
        prompt: string;
        noteId: string;
        noteText: string;
        attachment?: Attachment;
        resume: boolean;
      }
  );
export interface WorkspaceBridge {
  dsh(input: DshRequest): Promise<Result<DshState>>;
  dshEnabled(value: boolean): Promise<Result<boolean>>;
  preview(
    input: TerminalTarget & { path: string },
  ): Promise<Result<{ size: number; text: string | null }>>;
  files(
    input: TerminalTarget & { path: string; open: boolean },
  ): Promise<Result<{ name: string; folder: boolean }[]>>;
  git(
    input: TerminalTarget & { action: GitAction; path: string; value: string },
  ): Promise<Result<GitState>>;
  terminalEnabled(enabled: boolean): Promise<Result<boolean>>;
  terminal(request: TerminalRequest): Promise<Result<TerminalState>>;
  onTerminal(callback: (event: TerminalEvent) => void): () => void;
  snapshots(
    id: string,
  ): Promise<Result<{ id: string; time: number; count: number }[]>>;
  search(workspaceId: string): Promise<Result<SearchCanvas[]>>;
  navigate(request: Navigation): Promise<Result<Session | null>>;
  save(document: DocumentState): Promise<Result<number>>;
  onClose(request: (token: string) => void): () => void;
  finishClose(token: string, saved: boolean): void;
}
