import { describe, expect, it, vi } from "vitest";
import {
  CommandRegistry,
  displayShortcut,
  normalizeShortcut,
  shortcutFromKey,
  type Command,
} from "../src/index";

function command(id: string, ...defaults: string[]): Command {
  return {
    id,
    defaults,
    category: "plugins",
    name: { zh: "示例", en: "Example" },
    run: vi.fn(),
  };
}

describe("shortcuts", () => {
  it("uses one spelling for search, recording and execution", () => {
    expect(normalizeShortcut(" shift + control + z ")).toBe("Ctrl+Shift+Z");
    expect(shortcutFromKey({ key: "Z", metaKey: true, shiftKey: true })).toBe(
      "Ctrl+Shift+Z",
    );
    expect(shortcutFromKey({ key: ",", ctrlKey: true })).toBe("Ctrl+,");
    expect(shortcutFromKey({ key: "?", shiftKey: true })).toBe("Shift+/");
    expect(displayShortcut("Shift+/")).toBe("?");
    expect(shortcutFromKey({ key: "+", shiftKey: true, ctrlKey: true })).toBe(
      "Ctrl+Shift+=",
    );
    expect(normalizeShortcut("alt+ctrl+f10")).toBe("Ctrl+Alt+F10");
  });
  it("rejects composition, reserved keys and malformed bindings", () => {
    for (const key of [
      "Dead",
      "Process",
      "Escape",
      "Tab",
      "Control",
      "",
      "Ctrl+Ctrl+V",
      "Ctrl+Shift",
      "F99",
    ])
      expect(normalizeShortcut(key)).toBeUndefined();
    expect(shortcutFromKey({ key: "t", isComposing: true })).toBeUndefined();
    expect(shortcutFromKey({ key: "h", keyCode: 229 })).toBeUndefined();
  });
  it("requires explicit confirmation, keeps remaining aliases and saves once", () => {
    const save = vi.fn();
    const registry = new CommandRegistry(undefined, save);
    registry.register(command("redo", "Ctrl+Shift+Z", "Ctrl+Y"));
    registry.register(command("tool", "T"));
    const conflicts = registry.change("tool", ["ctrl+y"]);
    expect(conflicts.map((c) => c.owner.id)).toEqual(["redo"]);
    expect(registry.lookup("T")?.id).toBe("tool");
    expect(save).not.toHaveBeenCalled();
    registry.change("tool", ["Ctrl+Y"], conflicts);
    expect(registry.lookup("Ctrl+Y")?.id).toBe("tool");
    expect(registry.lookup("Ctrl+Shift+Z")?.id).toBe("redo");
    expect(save).toHaveBeenCalledExactlyOnceWith({
      redo: ["Ctrl+Shift+Z"],
      tool: ["Ctrl+Y"],
    });
    expect(registry.change("redo", null)).toHaveLength(1);
    registry.resetAll();
    expect(registry.lookup("Ctrl+Y")?.id).toBe("redo");
    expect(registry.lookup("T")?.id).toBe("tool");
  });
  it("does not let a shadowed plugin default intercept an explicit replacement", () => {
    const registry = new CommandRegistry();
    registry.register(command("a", "V"));
    registry.register(command("b.plugin", "V", "F6"));
    registry.register(command("c.plugin", "T"));
    const pending = registry.change("c.plugin", ["V"]);
    registry.change("c.plugin", ["V"], pending);
    expect(registry.lookup("V")?.id).toBe("c.plugin");
    expect(registry.lookup("F6")?.id).toBe("b.plugin");
  });
  it("checks all owners again when restoring multiple defaults", () => {
    const registry = new CommandRegistry({ a: [] });
    registry.register(command("a", "X", "Y"));
    registry.register(command("b", "X"));
    const before = registry.change("a", null);
    registry.register(command("c", "Y"));
    const now = registry.change("a", null, before);
    expect(now).toHaveLength(2);
    expect(registry.lookup("X")?.id).toBe("b");
    registry.change("a", null, now);
    expect(registry.lookup("X")?.id).toBe("a");
    expect(registry.lookup("Y")?.id).toBe("a");
  });
  it("registers and disposes live extensions without dropping dormant preferences", () => {
    const registry = new CommandRegistry({ "demo.action": ["Alt+K"] });
    const plugin = command("demo.action", "H");
    const listener = vi.fn();
    const unsubscribe = registry.subscribe(listener);
    const remove = registry.register(plugin);
    expect(registry.lookup("Alt+K")?.id).toBe(plugin.id);
    expect(() => registry.register(plugin)).toThrow(/Duplicate/);
    expect(registry.execute(plugin.id)).toBe(true);
    expect(plugin.run).toHaveBeenCalledOnce();
    remove();
    expect(registry.lookup("Alt+K")).toBeUndefined();
    expect(registry.execute(plugin.id)).toBe(false);
    unsubscribe();
    registry.register(plugin);
    remove();
    expect(registry.lookup("Alt+K")?.id).toBe(plugin.id);
    expect(listener).toHaveBeenCalledTimes(2);
  });
  it("ignores malformed entries, keeps explicit clears and blocks duplicate owners", () => {
    const registry = new CommandRegistry({ a: null, b: ["Ctrl+Z", 5], c: [] });
    registry.register(command("a", "V"));
    registry.register(command("b", "H"));
    registry.register(command("c", "T"));
    registry.register(command("plugin.action", "V", "F8"));
    expect(registry.list().map((item) => item.keys)).toEqual([
      ["V"],
      ["H"],
      [],
      ["F8"],
    ]);
    expect(() => registry.change("a", ["Escape"])).toThrow();
    expect(() => registry.register(command("invalid", "Ctrl"))).toThrow();
    registry.change("c", null);
    expect(registry.lookup("T")?.id).toBe("c");
  });
});
