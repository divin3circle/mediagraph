"use client";

import type { CSSProperties, HTMLAttributes } from "react";

export type PlayState = "running" | "paused";

export interface RibbonProps extends Omit<
  HTMLAttributes<HTMLSpanElement>,
  "children" | "color"
> {
  size?: number;
  color?: string;
  duration?: number;
  playState?: PlayState;
}

const DEFAULT_SIZE = 20;
const DEFAULT_DURATION = 1600;

export default function Ribbon({
  size = DEFAULT_SIZE,
  color,
  duration,
  playState,
  className,
  style,
  ...rest
}: RibbonProps) {
  const rootStyle: CSSProperties = {
    ["--lsv-size" as string]: `${size}px`,
    ["--_duration" as string]:
      duration === undefined
        ? `var(--lsv-duration, ${DEFAULT_DURATION}ms)`
        : `${duration}ms`,
    ["--_play-state" as string]: playState ?? "var(--lsv-play-state, running)",
    color,
    ...style,
  };

  return (
    <span
      aria-hidden="true"
      {...rest}
      className={["lsv", "lsv-ribbon", className].filter(Boolean).join(" ")}
      style={rootStyle}
    >
      {Array.from({ length: 3 }, (_, i) => (
        <span key={i} style={{ ["--i" as string]: i } as CSSProperties} />
      ))}
    </span>
  );
}
