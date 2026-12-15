import { afterEach, expect, test, vi } from "vitest";
import { viewportMemory } from "../src/renderer/viewport";

const size = { innerWidth: 800, innerHeight: 600 };
const home = { x: 400, y: 300, zoom: 1 };
function fixture() {
  const data = new Map<string, string>();
  const storage = {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: vi.fn((key: string, value: string) => {
      data.set(key, value);
    }),
  };
  return {
    storage,
    open: (workspace = "a", canvas = "b") =>
      viewportMemory(workspace, canvas, () => storage),
  };
}
afterEach(() => {
  vi.useRealTimers();
});
test("coalesces changes, preserving fractional world center at a different size", () => {
  vi.useFakeTimers();
  const { open, storage } = fixture();
  const a = open();
  expect(a.viewport(size)).toEqual(home);
  a.flush();
  for (let i = 0; i <= 100; i++)
    a.move({ ...home, x: 500.25, y: i, zoom: 2 }, size);
  expect(storage.setItem).not.toHaveBeenCalled();
  vi.runAllTimers();
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(open().viewport({ innerWidth: 1000, innerHeight: 500 })).toEqual({
    x: 600.25,
    y: 50,
    zoom: 2,
  });
});
test("flush commits the latest valid move immediately to its original ID pair", () => {
  vi.useFakeTimers();
  const { open, storage } = fixture();
  const a = open();
  a.move({ ...home, x: 250 }, size);
  a.move({ ...home, x: NaN }, size);
  a.flush();
  expect(open().viewport(size).x).toBe(250);
  expect(open("other").viewport(size)).toEqual(home);
  expect(open("a", "other").viewport(size)).toEqual(home);
  vi.runAllTimers();
  expect(storage.setItem).toHaveBeenCalledTimes(1);
});
test.each([
  "{",
  "null",
  '{"x":0,"y":1,"zoom":3}',
  '{"x":1e999,"y":1,"zoom":1}',
  '{"x":1,"y":"2","zoom":1}',
])("reject corrupt record %s", (raw) => {
  const { open, storage } = fixture();
  storage.getItem = () => raw;
  expect(open().viewport(size)).toEqual(home);
});
test("storage failure does not block closing", () => {
  const a = viewportMemory("a", "b", () => {
    throw new Error("blocked");
  });
  expect(a.viewport(size)).toEqual(home);
  a.move({ ...home, x: 0 }, size);
  expect(a.flush).not.toThrow();
});
