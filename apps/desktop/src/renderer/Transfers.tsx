import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type DragEvent,
} from "react";
import type { Attachment } from "../workspace";
import { usePreferences } from "./preferences";
export type Transfer =
  | Attachment
  | { kind: "directory"; source: string; path: string }
  | { kind: "answer"; source: string; text: string };
import type { TextNode } from "@omniflow/core";
type Links = {
  targets: TextNode[];
  drag: (e: DragEvent, value: Transfer) => void;
  receive: (e: DragEvent) => Transfer | undefined;
  offer: (id: string, value: Transfer) => boolean;
  pending: Map<string, Transfer>;
  clear: (id: string) => void;
  append: (id: string, value: string) => boolean;
};
const Context = createContext<Links | null>(null);
export function Transfers({
  targets,
  append,
  children,
}: {
  targets: TextNode[];
  append: Links["append"];
  children: ReactNode;
}) {
  const [pending, setPending] = useState(new Map<string, Transfer>());
  const held = useRef<{ token: string; value: Transfer } | undefined>(
    undefined,
  );
  useEffect(() => {
    if (!pending.size) return;
    const ids = new Set(targets.map((t) => t.id));
    const valid = new Map(
      [...pending].filter(
        ([id, value]) => ids.has(id) && ids.has(value.source),
      ),
    );
    if (valid.size !== pending.size) setPending(valid);
  }, [targets, pending]);
  function offer(id: string, value: Transfer) {
    if (
      ("text" in value &&
        (!value.text ||
          (value.kind !== "answer" && value.text.length > 100000))) ||
      pending.has(id) ||
      !targets.some((t) => t.id === id) ||
      !targets.some((t) => t.id === value.source)
    )
      return false;
    setPending((old) => new Map(old).set(id, value));
    return true;
  }
  const value: Links = {
    targets,
    append,
    pending,
    offer,
    clear(id) {
      setPending((old) => {
        const next = new Map(old);
        next.delete(id);
        return next;
      });
    },
    drag(e, value) {
      const token = crypto.randomUUID();
      held.current = { token, value };
      e.dataTransfer.effectAllowed = "copy";
      e.dataTransfer.setData("application/x-omniflow", token);
    },
    receive(e) {
      const current = held.current;
      held.current = undefined;
      if (
        current &&
        e.dataTransfer.getData("application/x-omniflow") === current.token
      )
        return current.value;
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLinks() {
  return useContext(Context)!;
}
export function useDrop(id: string, kind: Transfer["kind"], blocked: boolean) {
  const links = useLinks();
  const [over, setOver] = useState(false);
  return {
    "data-receiving": over,
    onDragOverCapture(e: DragEvent) {
      if (!e.dataTransfer.types.includes("application/x-omniflow")) return;
      e.preventDefault();
      e.stopPropagation();
      if (!blocked) {
        setOver(true);
        e.dataTransfer.dropEffect = "copy";
      }
    },
    onDragLeave: () => setOver(false),
    onDropCapture(e: DragEvent) {
      setOver(false);
      if (!e.dataTransfer.types.includes("application/x-omniflow")) return;
      e.preventDefault();
      e.stopPropagation();
      const value = links.receive(e);
      if (
        !blocked &&
        value &&
        (value.kind === kind || (kind === "selection" && value.kind === "file"))
      )
        links.offer(id, value);
    },
  };
}
export function Destination({ value }: { value: Attachment }) {
  const { zh } = usePreferences();
  const links = useLinks();
  const [sent, setSent] = useState("");
  const options = links.targets.filter((t) => t.app?.type === "dsh");
  return (
    <select
      className="send-to"
      disabled={!options.length || !value.text || value.text.length > 100000}
      aria-label={zh ? "发送到 DSH" : "Send to DSH"}
      value=""
      onChange={(e) => {
        const id = e.target.value;
        setSent(links.offer(id, value) ? id : "");
      }}
    >
      <option value="" disabled>
        {!options.length
          ? zh
            ? "请先创建 DSH"
            : "Create DSH first"
          : value.text.length > 100000
            ? zh
              ? "超过 10 万字"
              : "Over 100k characters"
            : links.pending.get(sent)?.source === value.source
              ? zh
                ? "已附加至 DSH"
                : "Attached to DSH"
              : zh
                ? "发送到 DSH"
                : "Send to DSH"}
      </option>
      {options.map((t, i) => (
        <option key={t.id} value={t.id} disabled={links.pending.has(t.id)}>
          DSH {i + 1} · {t.id.slice(0, 6)}
        </option>
      ))}
    </select>
  );
}
