import { useState, useRef, useEffect } from "react";
import { usePreferences } from "./preferences";
import type { AppViewProps } from "./appViews";
interface WebviewTag extends HTMLElement {
  partition: string;
  src: string;
  getURL(): string;
  canGoBack(): boolean;
  canGoForward(): boolean;
  goBack(): void;
  goForward(): void;
  stop(): void;
  reload(): void;
}
import "./workbench.css";
function urlOf(value: string) {
  try {
    const url = new URL(value.includes("://") ? value : "https://" + value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : "";
  } catch {
    return "";
  }
}
export default function BrowserView({
  text,
  commit,
  locked,
  workspaceId,
  canvasId,
  id,
}: AppViewProps) {
  const { zh } = usePreferences();
  const host = useRef<HTMLDivElement>(null);
  const guest = useRef<WebviewTag | null>(null);
  const [address, setAddress] = useState(text);
  const [failed, setFailed] = useState(false);
  const [back, setBack] = useState(false);
  const [forward, setForward] = useState(false);
  const [loading, setLoading] = useState(false);
  const displayed = useRef("");
  const save = useRef(commit);
  save.current = commit;
  useEffect(() => {
    const view = document.createElement("webview") as WebviewTag;
    view.partition = ["browser", workspaceId, canvasId, id].join("-");
    view.style.cssText = "width:100%;height:100%";
    const update = () => {
      const url = view.getURL();
      if (!urlOf(url)) return;
      displayed.current = url;
      setAddress(url);
      setBack(view.canGoBack());
      setForward(view.canGoForward());
      save.current(url, true);
    };
    view.addEventListener("did-navigate", update);
    view.addEventListener("did-navigate-in-page", update);
    view.addEventListener("did-start-loading", () => {
      setFailed(false);
      setLoading(true);
    });
    view.addEventListener("did-stop-loading", () => setLoading(false));
    view.addEventListener("did-fail-load", (e) => {
      if (
        "isMainFrame" in e &&
        e.isMainFrame &&
        "errorCode" in e &&
        e.errorCode !== -3
      )
        setFailed(true);
    });
    host.current!.append(view);
    guest.current = view;
    return () => {
      guest.current = null;
      view.remove();
    };
  }, [workspaceId, canvasId, id]);
  useEffect(() => {
    const view = guest.current;
    setAddress(text);
    if (!view || displayed.current === text) return;
    if (!text) {
      view.removeAttribute("src");
      displayed.current = "";
      return;
    }
    if (urlOf(text)) view.src = urlOf(text);
  }, [text]);
  return (
    <section className="workbench browser-view">
      <form
        className="row"
        onSubmit={(e) => {
          e.preventDefault();
          const url = urlOf(address.trim());
          setFailed(!url);
          if (url && guest.current) guest.current.src = url;
        }}
      >
        <button
          type="button"
          aria-label={zh ? "后退" : "Back"}
          disabled={!back || locked}
          onClick={() => guest.current?.goBack()}
        >
          ←
        </button>
        <button
          type="button"
          aria-label={zh ? "前进" : "Forward"}
          disabled={!forward || locked}
          onClick={() => guest.current?.goForward()}
        >
          →
        </button>
        <input
          disabled={locked}
          value={address}
          placeholder={zh ? "输入网址" : "Enter URL"}
          onChange={(e) => setAddress(e.target.value)}
        />
        <button disabled={locked} className="primary">
          {zh ? "访问" : "Go"}
        </button>
        <button
          type="button"
          aria-label={loading ? (zh ? "停止" : "Stop") : zh ? "刷新" : "Reload"}
          disabled={!text || locked}
          onClick={() =>
            loading ? guest.current?.stop() : guest.current?.reload()
          }
        >
          {loading ? "×" : "↻"}
        </button>
      </form>
      {failed && (
        <span role="alert">{zh ? "无法打开该网址" : "Unable to open URL"}</span>
      )}
      <div ref={host} inert={locked} style={{ flex: 1, minHeight: 80 }} />
    </section>
  );
}
