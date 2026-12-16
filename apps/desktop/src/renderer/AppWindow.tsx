import {
  useLayoutEffect,
  Component,
  Suspense,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { appView, type WindowApp, type AppViewProps } from "./appViews";
import { usePreferences } from "./preferences";

class ViewBoundary extends Component<{ children: ReactNode; message: string }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="alert">{this.props.message}</p>
    ) : (
      this.props.children
    );
  }
}

function WindowIcon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

type WindowProps = Omit<AppViewProps, "focused" | "visible"> & {
  app: WindowApp;
  width?: number;
  height?: number;
  exitResize: () => void;
  resizeHandle: ReactNode;
};
export function AppWindow({
  app,
  width,
  height,
  exitResize,
  resizeHandle,
  ...props
}: WindowProps) {
  const { zh } = usePreferences();
  const { View, icon, title } = appView(app);
  const label = zh ? app.zh : app.en;
  const name = title(props.text) || label;
  const [mini, setMini] = useState(false);
  const [focused, setFocused] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  // React Flow listens on native ancestors before React's delegated handlers.
  useLayoutEffect(() => {
    if (!focused) return;
    const frame = dialog.current!;
    const stop = (event: Event) => event.stopPropagation();
    const events = ["mousedown", "touchstart", "wheel"];
    for (const type of events) frame.addEventListener(type, stop);
    return () => {
      for (const type of events) frame.removeEventListener(type, stop);
    };
  }, [focused]);
  const restore = zh ? "还原" : "Restore";
  const focus = zh ? "专注" : "Focus";
  const minimize = zh ? "最小化" : "Minimize";
  function toggleFocus() {
    exitResize();
    const el = dialog.current!;
    if (el.matches(":modal")) el.close();
    else {
      // Preserve the canvas appearance without mounting a second app session.
      const snapshot = el.cloneNode(true) as HTMLDialogElement;
      snapshot.inert = true;
      snapshot
        .querySelectorAll("[id]")
        .forEach((element) => element.removeAttribute("id"));
      backdrop.current!.replaceChildren(snapshot);
      const copies = snapshot.querySelectorAll("*");
      el.querySelectorAll("*").forEach((element, index) => {
        if (element.scrollTop) copies[index].scrollTop = element.scrollTop;
        if (element.scrollLeft) copies[index].scrollLeft = element.scrollLeft;
      });
      el.open = false;
      el.showModal();
      setFocused(true);
    }
  }
  const collapsed = mini && !focused;
  return (
    <div
      className="note app-window"
      style={{
        width: width ?? app.defaultSize.width,
        height: mini ? 44 : (height ?? app.defaultSize.height),
      }}
    >
      <div
        ref={backdrop}
        className="app-backdrop-copy"
        aria-hidden="true"
        inert
      />
      {/* Keep one mounted view while promoting the frame to the modal top layer. */}
      <dialog
        open
        ref={dialog}
        className={
          focused ? "app-frame nodrag nopan nowheel nokey" : "app-frame"
        }
        aria-label={name}
        onCancel={(event) => {
          if (!focused) event.preventDefault();
        }}
        onClose={(event) => {
          backdrop.current?.replaceChildren();
          event.currentTarget.open = true;
          setFocused(false);
        }}
        onContextMenu={(e) => {
          if (focused) e.stopPropagation();
        }}
      >
        <header className="app-titlebar" onDoubleClick={toggleFocus}>
          <span className="app-symbol" title={label}>
            <WindowIcon path={icon} />
          </span>
          {name !== label && <span className="app-label">{label}</span>}
          <b title={name}>{name}</b>
          {collapsed && (
            <small>
              {props.locked
                ? zh
                  ? "只读"
                  : "Read only"
                : zh
                  ? "已最小化"
                  : "Minimized"}
            </small>
          )}
          {!focused && (
            <button
              className="nodrag"
              aria-label={mini ? restore : minimize}
              title={mini ? restore : minimize}
              onDoubleClick={(e) => e.stopPropagation()}
              onClick={() => {
                exitResize();
                setMini(!mini);
              }}
            >
              <WindowIcon path={mini ? "M5 15l7-7 7 7" : "M5 17h14"} />
            </button>
          )}
          <button
            className="nodrag"
            aria-label={focused ? restore : focus}
            title={focused ? restore : focus}
            onDoubleClick={(e) => e.stopPropagation()}
            onClick={toggleFocus}
          >
            <WindowIcon
              path={
                focused
                  ? "M20 10h-6V4m0 6 7-7M4 14h6v6m0-6-7 7"
                  : "M14 4h6v6M20 4l-7 7M10 20H4v-6m0 6 7-7"
              }
            />
          </button>
        </header>
        <div
          hidden={collapsed}
          className="app-content nodrag nopan nowheel nokey"
          onFocusCapture={exitResize}
          onPointerDown={exitResize}
        >
          <ViewBoundary
            message={zh ? "应用内容加载失败" : "Could not load this app"}
          >
            <Suspense
              fallback={
                <span role="status">{zh ? "加载中…" : "Loading…"}</span>
              }
            >
              <View {...props} visible={!collapsed} focused={focused} />
            </Suspense>
          </ViewBoundary>
        </div>
      </dialog>
      {!mini && !focused && resizeHandle}
    </div>
  );
}
