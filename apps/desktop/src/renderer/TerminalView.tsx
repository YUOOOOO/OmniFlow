import { useDrop, useLinks } from "./Transfers";
import { useLayoutEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import type { AppViewProps } from "./appViews";
import { usePreferences } from "./preferences";
import "@xterm/xterm/css/xterm.css";
import "./terminal.css";

export default function TerminalView({
  instance,
  workspaceId,
  canvasId,
  id,
  locked,
  visible,
  flush,
}: AppViewProps) {
  const { zh } = usePreferences();
  const container = useRef<HTMLDivElement>(null);
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [generation, setGeneration] = useState(0);
  const target = { workspaceId, canvasId, id };
  useLayoutEffect(() => {
    const element = container.current!;
    setBusy(true);
    const terminal = new Terminal({
      cursorBlink: true,
      disableStdin: locked,
      fontFamily: '"Cascadia Mono", Consolas, "Microsoft YaHei UI", monospace',
      fontSize: 16,
      lineHeight: 1.25,
      minimumContrastRatio: 5.5,
      scrollback: 2000,
      allowTransparency: true,
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.open(element);
    const updateTheme = () => {
      const style = getComputedStyle(element);
      const color = (name: string) => style.getPropertyValue(name).trim();
      terminal.options.theme = {
        background: color("--card"),
        foreground: color("--ink"),
        cursor: color("--focus"),
        cursorAccent: color("--card"),
        black: color("--term-black"),
        red: color("--term-red"),
        green: color("--term-green"),
        yellow: color("--term-yellow"),
        blue: color("--term-blue"),
        magenta: color("--term-magenta"),
        cyan: color("--term-cyan"),
        white: color("--term-white"),
        brightBlack: color("--term-muted"),
        brightRed: color("--term-bright-red"),
        brightGreen: color("--term-bright-green"),
        brightYellow: color("--term-bright-yellow"),
        brightBlue: color("--term-bright-blue"),
        brightMagenta: color("--term-bright-magenta"),
        brightCyan: color("--term-bright-cyan"),
        brightWhite: color("--ink"),
      };
    };
    updateTheme();
    const theme = new MutationObserver(updateTheme);
    theme.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "data-accent", "data-paper"],
    });
    let live = true,
      active = false,
      offset = 0,
      ready = false;
    const target = { workspaceId, canvasId, id };
    const send = async (
      request:
        | { action: "write"; data: string }
        | { action: "resize"; cols: number; rows: number },
    ) => {
      if (!active || locked) return;
      const result = await window.workspace
        .terminal({ ...target, ...request })
        .catch(() => null);
      if (live && !result?.ok) setFailed(true);
    };
    const resize = () => {
      if (!element.clientHeight || !element.clientWidth) return;
      fit.fit();
      void send({
        action: "resize",
        cols: Math.min(500, terminal.cols),
        rows: Math.min(300, terminal.rows),
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    const input = terminal.onData((data) => {
      if (!ready) return;
      for (let i = 0; i < data.length; i += 65536)
        void send({ action: "write", data: data.slice(i, i + 65536) });
    });
    function receive(state: import("../workspace").TerminalState) {
      const size = state.offset - offset;
      if (size > 0) terminal.write(state.output.slice(-size));
      offset = state.offset;
      active = state.running;
      setRunning(active);
    }
    const pending: import("../workspace").TerminalState[] = [];
    const remove = window.workspace.onTerminal((event) => {
      if (
        event.workspaceId === workspaceId &&
        event.canvasId === canvasId &&
        event.id === id
      ) {
        if (ready) receive(event);
        else pending.push(event);
      }
    });
    void window.workspace
      .terminal({ ...target, action: "attach" })
      .then((result) => {
        if (!live) return;
        if (result.ok) {
          receive(result.value);
          for (const event of pending)
            if (event.offset >= offset) receive(event);
          pending.length = 0;
          ready = true;
          resize();
          if (active && generation && !locked) terminal.focus();
        } else setFailed(true);
        setBusy(false);
      })
      .catch(() => {
        if (live) {
          setFailed(true);
          setBusy(false);
        }
      });
    return () => {
      live = false;
      remove();
      observer.disconnect();
      theme.disconnect();
      input.dispose();
      terminal.dispose();
    };
  }, [workspaceId, canvasId, id, locked, generation]);
  const links = useLinks();
  const incoming = links.pending.get(id);
  const drop = useDrop(
    id,
    "directory",
    locked || running || busy || !!incoming,
  );
  async function toggle(directory?: string) {
    setBusy(true);
    setFailed(false);
    try {
      if (!(await flush())) throw Error("save");
      const result = await window.workspace.terminal({
        ...target,
        action: running ? "stop" : "start",
        directory,
      });
      if (!result.ok) throw Error("terminal");
      if (directory !== undefined) links.clear(id);
      setGeneration((n) => n + 1);
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return (
    <div className="terminal-view" {...drop} hidden={!visible}>
      {incoming?.kind === "directory" && (
        <div className="transfer-bar">
          <span title={incoming.path}>{incoming.path}</span>
          <button onClick={() => links.clear(id)}>
            {zh ? "取消" : "Cancel"}
          </button>
          <button
            disabled={locked || busy || running}
            onClick={() => void toggle(incoming.path)}
          >
            {zh ? "在此启动终端" : "Start here"}
          </button>
        </div>
      )}
      <div className="terminal-surface" ref={container} />
      <div className="terminal-actions">
        <span role="status">
          {failed
            ? zh
              ? "终端操作失败"
              : "Terminal action failed"
            : running
              ? zh
                ? "运行中"
                : "Running"
              : zh
                ? "已停止"
                : "Stopped"}
        </span>
        {typeof instance.payload === "string" && instance.payload && (
          <span title={instance.payload}>{instance.payload}</span>
        )}
        <button
          disabled={busy || locked || !!incoming}
          onClick={() => void toggle()}
        >
          {running
            ? zh
              ? "停止"
              : "Stop"
            : zh
              ? "启动终端"
              : "Start terminal"}
        </button>
      </div>
    </div>
  );
}
