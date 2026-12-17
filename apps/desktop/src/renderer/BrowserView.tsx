import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Clock3,
  Globe2,
  History,
  House,
  LockKeyhole,
  RotateCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Tool } from "./Workbench";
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
// Adapted from Cate browserUrl.ts (MIT). Restrict the guest to web schemes.
function urlOf(value: string, search = false) {
  if (
    !value ||
    /^(file|data|javascript|about):/i.test(value) ||
    /^[\\/]/.test(value)
  )
    return "";
  if (
    search &&
    !/^https?:\/\//i.test(value) &&
    (/\s/.test(value) || (!/[.:]/.test(value) && value !== "localhost"))
  )
    return "https://www.bing.com/search?q=" + encodeURIComponent(value);
  if (/^(localhost|127\.0\.0\.1)(:|\/|$)/i.test(value))
    value = "http://" + value;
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
  const storageKey = JSON.stringify(["browser", workspaceId, canvasId, id]);
  function restore(name: string): string[] {
    try {
      const data: unknown = JSON.parse(
        localStorage.getItem(storageKey + name) ?? "[]",
      );
      return Array.isArray(data)
        ? data
            .filter((v) => typeof v === "string" && urlOf(v) === v)
            .slice(0, 60)
        : [];
    } catch {
      return [];
    }
  }
  const [recent, setRecent] = useState(() => restore("recent"));
  const [saved, setSaved] = useState(() => restore("saved"));
  const [panel, setPanel] = useState<"home" | "history" | "page">(
    text ? "page" : "home",
  );
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(storageKey + "recent", JSON.stringify(recent));
      localStorage.setItem(storageKey + "saved", JSON.stringify(saved));
    } catch {
      setStorageError(true);
    }
  }, [storageKey, recent, saved]);
  const input = useRef<HTMLInputElement>(null);
  function visit(value: string) {
    const url = urlOf(value.trim(), true);
    setFailed(!url);
    if (!url || !guest.current || locked) return;
    setAddress(url);
    setPanel("page");
    if (url === displayed.current) guest.current.reload();
    else guest.current.src = url;
  }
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
      setRecent((rows) => [url, ...rows.filter((v) => v !== url)].slice(0, 60));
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
      setPanel("home");
      displayed.current = "";
      return;
    }
    if (urlOf(text)) {
      setPanel("page");
      view.src = urlOf(text);
    }
  }, [text]);
  const marked = saved.includes(text);
  const home = panel === "home";
  const links = panel === "history" ? recent : saved;
  return (
    <section className="workbench browser-view">
      <form
        className="bar address"
        onSubmit={(e) => {
          e.preventDefault();
          visit(address);
        }}
      >
        <Tool
          icon={ArrowLeft}
          label={zh ? "后退" : "Back"}
          disabled={locked || (!back && (!text || panel === "page"))}
          onClick={() => {
            if (panel !== "page") {
              setPanel("page");
              setAddress(text);
            } else guest.current?.goBack();
          }}
        />
        <Tool
          icon={ArrowRight}
          label={zh ? "前进" : "Forward"}
          disabled={!forward || locked}
          onClick={() => {
            setPanel("page");
            guest.current?.goForward();
          }}
        />
        <Tool
          icon={loading ? X : RotateCw}
          label={loading ? (zh ? "停止" : "Stop") : zh ? "刷新" : "Reload"}
          disabled={locked || (!text && !loading)}
          onClick={() => {
            setPanel("page");
            if (loading) guest.current?.stop();
            else guest.current?.reload();
          }}
        />
        <Tool
          icon={House}
          label={zh ? "起始页" : "Home"}
          onClick={() => {
            setAddress("");
            setPanel("home");
            input.current?.focus();
          }}
        />
        <label className="location grow">
          {address.startsWith("https:") ? <LockKeyhole /> : <Search />}
          <input
            ref={input}
            className="grow"
            disabled={locked}
            value={address}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setAddress(e.target.value)}
            placeholder={
              zh ? "搜索 Bing 或输入网址" : "Search Bing or enter URL"
            }
          />
          <Tool
            icon={marked ? BookmarkCheck : Bookmark}
            label={
              marked
                ? zh
                  ? "取消收藏"
                  : "Remove bookmark"
                : zh
                  ? "收藏"
                  : "Bookmark"
            }
            disabled={locked || !text || panel !== "page"}
            aria-pressed={marked}
            onClick={() =>
              setSaved(
                marked
                  ? saved.filter((v) => v !== text)
                  : [text, ...saved].slice(0, 60),
              )
            }
          />
        </label>
        <Tool
          icon={History}
          label={zh ? "浏览历史" : "History"}
          aria-pressed={panel === "history"}
          onClick={() =>
            setPanel(panel === "history" ? (text ? "page" : "home") : "history")
          }
        />
      </form>
      {(failed || storageError) && (
        <span role="alert">
          {storageError
            ? zh
              ? "本地记录保存失败"
              : "Local storage failed"
            : zh
              ? "无法打开网址，请检查地址和网络"
              : "Check address and connection"}
        </span>
      )}
      {panel !== "page" && (
        <div className="scroll start-page">
          {home && (
            <div className="welcome">
              <Globe2 />
              <b>{zh ? "快速访问" : "Quick access"}</b>
              <div className="suggestions">
                {["github.com", "developer.mozilla.org", "deepseek.com"].map(
                  (site) => (
                    <button key={site} onClick={() => visit(site)}>
                      {site}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}
          {(!home || links.length > 0) && (
            <div className="entry">
              <b className="grow">
                {home
                  ? zh
                    ? "收藏"
                    : "Bookmarks"
                  : zh
                    ? "浏览历史"
                    : "Browsing history"}
              </b>
              {!home && (
                <Tool
                  icon={Trash2}
                  label={zh ? "清空历史" : "Clear history"}
                  disabled={locked || !links.length}
                  onClick={() => setRecent([])}
                />
              )}
            </div>
          )}
          {!links.length && !home && (
            <div className="empty">
              {zh ? "暂无浏览记录" : "No history yet"}
            </div>
          )}
          {links.map((url) => (
            <button
              className="full"
              key={url}
              title={url}
              disabled={locked}
              onClick={() => visit(url)}
            >
              <Clock3 />
              <span className="cut">{url}</span>
            </button>
          ))}
        </div>
      )}
      <div
        hidden={panel !== "page"}
        ref={host}
        inert={locked}
        style={{ flex: 1, minHeight: 0 }}
      />
    </section>
  );
}
