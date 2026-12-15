import { expect, it } from "vitest";
import { parseZoom } from "../src/renderer/zoom";

it("converts a percentage to a viewport scale", () => {
  expect(parseZoom("137")).toBe(1.37);
  expect(parseZoom(" １２５．５％ ")).toBe(1.255);
});

it("uses the canvas zoom limits", () => {
  expect(parseZoom("0")).toBe(0.1);
  expect(parseZoom("201")).toBe(2);
});

it("rejects empty, partial and non-finite input", () => {
  for (const value of [
    "",
    " ",
    "25px",
    "-1",
    "1e2",
    "Infinity",
    "9".repeat(400),
  ])
    expect(parseZoom(value)).toBeNull();
});
