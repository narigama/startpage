import { cssColor } from "@/lib/dither";
import type { DitherColor, DitherPalette } from "@/lib/dither";

export interface ResolvedSolarPalette {
  readonly phase: string;
  readonly palette: DitherPalette;
  readonly vars: Record<string, string>;
}

interface SolarStop {
  readonly id: string;
  readonly hour: number;
  readonly shadow: string;
  readonly bright: string;
  readonly peakBoost: number;
  readonly darkPaper: string;
  readonly darkBorder: string;
  readonly darkPaperHue: number;
  readonly lightPaperHue: number;
}

const SOLAR_STOPS: readonly SolarStop[] = [
  {
    id: "dawn",
    hour: 5.0,
    shadow: "oklch(0.54 0.15 258)",
    bright: "oklch(0.84 0.14 42)",
    peakBoost: 50,
    darkPaper: "oklch(0.045 0.014 260)",
    darkBorder: "oklch(0.32 0.06 258)",
    darkPaperHue: 260,
    lightPaperHue: 55,
  },
  {
    id: "morning",
    hour: 9.0,
    shadow: "oklch(0.58 0.25 358)",
    bright: "oklch(0.84 0.19 64)",
    peakBoost: 50,
    darkPaper: "oklch(0.045 0.016 12)",
    darkBorder: "oklch(0.34 0.08 42)",
    darkPaperHue: 12,
    lightPaperHue: 68,
  },
  {
    id: "midday",
    hour: 13.0,
    shadow: "oklch(0.48 0.19 285)",
    bright: "oklch(0.87 0.18 78)",
    peakBoost: 50,
    darkPaper: "oklch(0.045 0.016 285)",
    darkBorder: "oklch(0.34 0.08 285)",
    darkPaperHue: 285,
    lightPaperHue: 82,
  },
  {
    id: "sunset",
    hour: 17.0,
    shadow: "oklch(0.54 0.25 305)",
    bright: "oklch(0.74 0.24 22)",
    peakBoost: 50,
    darkPaper: "oklch(0.045 0.018 308)",
    darkBorder: "oklch(0.34 0.08 310)",
    darkPaperHue: 308,
    lightPaperHue: 36,
  },
  {
    id: "dusk",
    hour: 21.0,
    shadow: "oklch(0.42 0.11 212)",
    bright: "oklch(0.68 0.16 30)",
    peakBoost: 24,
    darkPaper: "oklch(0.04 0.012 212)",
    darkBorder: "oklch(0.28 0.05 212)",
    darkPaperHue: 212,
    lightPaperHue: 48,
  },
  {
    id: "night",
    hour: 1.0,
    shadow: "oklch(0.32 0.13 322)",
    bright: "oklch(0.6 0.11 155)",
    peakBoost: 16,
    darkPaper: "oklch(0.036 0.012 322)",
    darkBorder: "oklch(0.24 0.05 322)",
    darkPaperHue: 322,
    lightPaperHue: 155,
  },
];

export const SOLAR_PHASE_COUNT = SOLAR_STOPS.length;

const mixOklch = (color: DitherColor, share: number, base: DitherColor) =>
  `color-mix(in oklch, ${cssColor(color)} ${share}%, ${cssColor(base)})`;

function makeDarkRamp(
  shadowHue: DitherColor,
  brightHue: DitherColor,
  peakBoost: number,
): DitherPalette {
  return [
    "--dither-paper",
    mixOklch(shadowHue, 30, "--dither-paper"),
    mixOklch(shadowHue, 70, "--dither-paper"),
    brightHue,
    peakBoost > 0
      ? mixOklch(brightHue, 100 - peakBoost, "--ink")
      : mixOklch(brightHue, 85, "--ink"),
  ];
}

function makeLightRamp(
  shadowHue: DitherColor,
  brightHue: DitherColor,
): DitherPalette {
  return [
    "--dither-paper",
    mixOklch(brightHue, 26, "--dither-paper"),
    mixOklch(brightHue, 68, "--dither-paper"),
    mixOklch(shadowHue, 82, "--ink"),
    mixOklch(shadowHue, 52, "--ink"),
  ];
}

function makeSurfaceVars(stop: SolarStop, isDark: boolean): Record<string, string> {
  if (isDark) {
    return {
      "--paper": stop.darkPaper,
      "--paper-lift": `oklch(0.115 0.014 ${stop.darkPaperHue})`,
      "--paper-inset": `color-mix(in oklch, ${stop.darkPaper} 95%, black)`,
      "--ink": "oklch(0.985 0 0)",
      "--ink-secondary": "oklch(0.75 0 0)",
      "--ink-muted": "oklch(0.708 0 0 / 75%)",
      "--hairline": "oklch(1 0 0 / 12%)",
      "--hairline-strong": stop.darkBorder,
    };
  }
  return {
    "--paper": `oklch(0.962 0.011 ${stop.lightPaperHue})`,
    "--paper-lift": `oklch(0.932 0.012 ${stop.lightPaperHue})`,
    "--paper-inset": `oklch(0.902 0.013 ${stop.lightPaperHue})`,
    "--ink": `oklch(0.18 0.014 ${stop.darkPaperHue})`,
    "--ink-secondary": `oklch(0.38 0.016 ${stop.darkPaperHue})`,
    "--ink-muted": `oklch(0.52 0.014 ${stop.darkPaperHue})`,
    "--hairline": `oklch(0.18 0.014 ${stop.darkPaperHue} / 12%)`,
    "--hairline-strong": `oklch(0.18 0.014 ${stop.darkPaperHue} / 24%)`,
  };
}

function locateSolarStop(hour: number) {
  const h = ((hour % 24) + 24) % 24;
  let idx = 0;
  let elapsed = 24;
  for (let i = 0; i < SOLAR_STOPS.length; i += 1) {
    const delta = (h - SOLAR_STOPS[i].hour + 24) % 24;
    if (delta < elapsed) {
      elapsed = delta;
      idx = i;
    }
  }
  const nextIdx = (idx + 1) % SOLAR_STOPS.length;
  const a = SOLAR_STOPS[idx];
  const b = SOLAR_STOPS[nextIdx];
  const span = (b.hour - a.hour + 24) % 24;
  const t = span > 0 ? Math.min(1, Math.max(0, elapsed / span)) : 0;
  const nearestIdx = t < 0.5 ? idx : nextIdx;
  return { a, b, nearestIdx, nearest: SOLAR_STOPS[nearestIdx], t };
}

export function nextSolarPhaseIndex(current: number | null, now: Date): number {
  const base =
    current ?? locateSolarStop(now.getHours() + now.getMinutes() / 60).nearestIdx;
  return (base + 1) % SOLAR_STOPS.length;
}

export function resolveSolarPalette(
  now: Date,
  isDark: boolean,
  phaseIndex: number | null = null,
): ResolvedSolarPalette {
  if (phaseIndex !== null) {
    const stop = SOLAR_STOPS[phaseIndex % SOLAR_STOPS.length];
    return {
      phase: stop.id,
      palette: isDark
        ? makeDarkRamp(stop.shadow, stop.bright, stop.peakBoost)
        : makeLightRamp(stop.shadow, stop.bright),
      vars: makeSurfaceVars(stop, isDark),
    };
  }

  const { a, b, nearest, t } = locateSolarStop(now.getHours() + now.getMinutes() / 60);
  const pct = Math.round(t * 100);
  const vars = makeSurfaceVars(nearest, isDark);

  if (pct === 0) {
    return {
      phase: a.id,
      palette: isDark
        ? makeDarkRamp(a.shadow, a.bright, a.peakBoost)
        : makeLightRamp(a.shadow, a.bright),
      vars,
    };
  }
  if (pct === 100) {
    return {
      phase: b.id,
      palette: isDark
        ? makeDarkRamp(b.shadow, b.bright, b.peakBoost)
        : makeLightRamp(b.shadow, b.bright),
      vars,
    };
  }

  const shadow = mixOklch(b.shadow, pct, a.shadow);
  const bright = mixOklch(b.bright, pct, a.bright);
  const peak = Math.round(a.peakBoost + (b.peakBoost - a.peakBoost) * t);

  return {
    phase: nearest.id,
    palette: isDark ? makeDarkRamp(shadow, bright, peak) : makeLightRamp(shadow, bright),
    vars,
  };
}

export function applyColorSchemeVars(vars: Record<string, string>): void {
  const root = document.documentElement;
  root.style.backgroundColor = "";
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}
