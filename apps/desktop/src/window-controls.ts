export interface WindowControls {
  minimize(): void;
  toggleMaximize(): void;
  close(): void;
  onMaximized(callback: (maximized: boolean) => void): () => void;
}
