import type { CSSProperties } from "react";

import { ditherMaskStyle } from "@/lib/dither";

/** Uses 22% ink tint over a 0.25 Bayer 8x8 mask so hover stipple stays subtle and legible. */
export function hoverMaskStyle(cell: number): CSSProperties {
  return {
    ...ditherMaskStyle(0.25, { matrix: "bayer8", cell }),
    backgroundColor: "color-mix(in oklch, var(--ink) 22%, transparent)",
  };
}

export function hairlineMaskStyle(cell: number, level = 0.28): CSSProperties {
  return ditherMaskStyle(level, { matrix: "bayer8", cell });
}
