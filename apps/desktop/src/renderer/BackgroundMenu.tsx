import { useLayoutEffect, useRef } from "react";
import type { Point } from "@omniflow/core";
import {
  patterns,
  usePatternLabels,
  usePreferences,
  type Pattern,
} from "./preferences";

export function BackgroundMenu({
  point,
  pattern,
  choose,
  close,
}: {
  point: Point;
  pattern: Pattern;
  choose: (value: Pattern) => void;
  close: () => void;
}) {
  const { zh } = usePreferences();
  const labels = usePatternLabels();
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current!;
    menu.showPopover();
    menu.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    return () => menu.hidePopover();
  }, [point]);
  return (
    <div
      popover="auto"
      role="group"
      aria-labelledby="background-title"
      className="background-menu"
      ref={ref}
      style={{
        left: `clamp(6px, ${point.x}px, 100vw - 186px)`,
        top: `clamp(36px, ${point.y}px, 100vh - 150px)`,
      }}
      onToggle={(event) => {
        if (event.newState === "closed") close();
      }}
    >
      <strong id="background-title">
        {zh ? "画布背景" : "Canvas background"}
      </strong>
      {patterns.map((value) => (
        <button
          key={value}
          aria-pressed={value === pattern}
          onClick={() => {
            choose(value);
            close();
          }}
        >
          <span aria-hidden="true" className={`swatch ${value}`} />
          {labels[value]}
        </button>
      ))}
    </div>
  );
}
