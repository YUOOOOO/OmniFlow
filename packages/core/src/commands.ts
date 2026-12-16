const modifiers = ["Ctrl", "Alt", "Shift"];
const shifted = '~!@#$%^&*()_+{}|:"<>?';
const plain = "`1234567890-=[]\\;',./";

// Ctrl is the portable primary modifier (Control or Command).
export function normalizeShortcut(value: string): string | undefined {
  if (typeof value !== "string") return;
  const parts = value
    .trim()
    .replace(/\s*\+\s*/g, "+")
    .split("+");
  let key = parts.pop()!.toUpperCase();
  const flags = new Set<string>();
  for (const part of parts) {
    const name = part.replace(/^(control|cmd|meta)$/i, "Ctrl");
    const flag = modifiers.find((m) => m.toLowerCase() === name.toLowerCase());
    if (!flag || flags.has(flag)) return;
    flags.add(flag);
  }
  const named = ["Delete", "Backspace"].find(
    (name) => name.toUpperCase() === key,
  );
  if (named) return [...modifiers.filter((m) => flags.has(m)), named].join("+");
  const index = shifted.indexOf(key);
  if (key.length === 1 && index >= 0) {
    key = plain[index];
    flags.add("Shift");
  }
  if (
    !/^(?:[A-Z0-9]|F(?:[1-9]|1\d|2[0-4]))$/.test(key) &&
    !(key.length === 1 && plain.includes(key))
  )
    return;
  return [...modifiers.filter((m) => flags.has(m)), key].join("+");
}

export function shortcutFromKey(event: {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  isComposing?: boolean;
  keyCode?: number;
}) {
  if (
    event.isComposing ||
    event.keyCode === 229 ||
    (event.ctrlKey && event.metaKey)
  )
    return;
  const key = event.key === "+" ? "Shift+=" : event.key;
  return normalizeShortcut(
    (event.ctrlKey || event.metaKey ? "Ctrl+" : "") +
      (event.altKey ? "Alt+" : "") +
      (event.shiftKey && key !== "Shift+=" ? "Shift+" : "") +
      key,
  );
}

export function displayShortcut(key: string) {
  return key === "Shift+/" ? "?" : key;
}

export type Command = Readonly<{
  id: string;
  name: Readonly<{ zh: string; en: string }>;
  category: "tools" | "edit" | "view" | "app" | "plugins";
  defaults: readonly string[];
  run: () => void;
}>;
export type BoundCommand = Command & { readonly keys: readonly string[] };
export type BindingConflict = { key: string; owner: BoundCommand };
export type CommandRegistration = (command: Command) => () => void;

function validId(id: string) {
  return typeof id === "string" && /^[a-zA-Z][\w.-]*$/.test(id);
}
function parseKeys(keys: unknown): string[] | undefined {
  if (!Array.isArray(keys)) return;
  const result = new Set<string>();
  for (const value of keys) {
    const key = normalizeShortcut(value);
    if (!key || result.has(key)) return;
    result.add(key);
  }
  return [...result];
}

export class CommandRegistry {
  private commands = new Map<string, Command>();
  private overrides = new Map<string, string[]>();
  private listeners = new Set<() => void>();
  private snapshot: readonly BoundCommand[] = [];

  constructor(
    saved?: unknown,
    private save?: (bindings: Record<string, string[]>) => void,
  ) {
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      for (const [id, value] of Object.entries(saved)) {
        const keys = parseKeys(value);
        if (validId(id) && keys) this.overrides.set(id, keys);
      }
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  list = () => this.snapshot;

  private refresh(persist = false) {
    // A late plug-in cannot steal a shortcut from an earlier registration.
    const used = new Set<string>();
    this.snapshot = Array.from(this.commands.values(), (command) => {
      const keys = (this.overrides.get(command.id) ?? command.defaults).filter(
        (key) => {
          if (used.has(key)) return false;
          used.add(key);
          return true;
        },
      );
      return { ...command, keys };
    });
    if (persist) this.save?.(Object.fromEntries(this.overrides));
    for (const listener of this.listeners) listener();
  }

  register: CommandRegistration = (command) => {
    const { id, name, category, run } = command;
    const defaults = parseKeys(command.defaults);
    if (
      !validId(id) ||
      !defaults ||
      typeof run !== "function" ||
      !name?.zh?.trim() ||
      !name.en?.trim() ||
      !["tools", "edit", "view", "app", "plugins"].includes(category)
    )
      throw new TypeError("Invalid command");
    if (this.commands.has(id)) throw new Error(`Duplicate command: ${id}`);
    const entry = { id, name: { ...name }, category, defaults, run };
    this.commands.set(id, entry);
    this.refresh();
    return () => {
      if (this.commands.get(id) !== entry) return;
      this.commands.delete(id);
      this.refresh();
    };
  };

  execute(id: string) {
    const command = this.commands.get(id);
    if (!command) return false;
    command.run();
    return true;
  }

  lookup(key: string) {
    const normalized = normalizeShortcut(key);
    if (normalized)
      return this.snapshot.find((item) => item.keys.includes(normalized));
  }

  // null restores the complete default set, [] explicitly unbinds it.
  change(
    id: string,
    input: readonly string[] | null,
    confirmed: readonly BindingConflict[] = [],
  ): BindingConflict[] {
    const command = this.commands.get(id);
    const keys = input === null ? command?.defaults : parseKeys(input);
    if (!command || !keys) throw new TypeError("Invalid binding");
    const conflicts: BindingConflict[] = [];
    for (const key of keys) {
      const owner = this.lookup(key);
      if (owner && owner.id !== id) conflicts.push({ key, owner });
    }
    if (
      conflicts.some(
        ({ key, owner }) =>
          !confirmed.some((c) => c.key === key && c.owner === owner),
      )
    )
      return conflicts;
    // Also exclude shadowed defaults so a third command cannot inherit
    // the key between the confirmed owner and the requested destination.
    for (const other of this.commands.values()) {
      if (other.id === id) continue;
      const current = this.overrides.get(other.id) ?? other.defaults;
      const remaining = current.filter((key) => !keys.includes(key));
      if (remaining.length !== current.length)
        this.overrides.set(other.id, remaining);
    }
    if (input === null) this.overrides.delete(id);
    else this.overrides.set(id, [...keys]);
    this.refresh(true);
    return [];
  }

  resetAll() {
    this.overrides.clear();
    this.refresh(true);
  }
}
