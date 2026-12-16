export type UpdateState = {
  phase:
    | "idle"
    | "unsupported"
    | "checking"
    | "latest"
    | "available"
    | "downloading"
    | "ready"
    | "saving"
    | "error";
  version?: string;
  percent?: number;
};
export interface UpdateBridge {
  action: (
    name: "status" | "check" | "download" | "install",
  ) => Promise<UpdateState>;
  subscribe: (callback: (state: UpdateState) => void) => () => void;
}
