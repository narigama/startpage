import { describe, expect, it } from "vitest";

import { BACKGROUND_IDS, BACKGROUND_PRESETS, nextBackgroundId } from "../backgrounds";
import type { BackgroundId } from "../backgrounds";
import {
  nextSolarPhaseIndex,
  resolveSolarPalette,
  SOLAR_PHASE_COUNT,
} from "../themes";

const REQUIRED_VARS = [
  "--paper",
  "--paper-lift",
  "--paper-inset",
  "--ink",
  "--ink-secondary",
  "--ink-muted",
  "--hairline",
  "--hairline-strong",
] as const;

const RESERVED_UNIFORMS = [
  "hzDaylight",
  "hzCloud",
  "hzRain",
  "hzFog",
  "hzSunX",
  "hzSunY",
  "hzMaxTone",
] as const;

describe("resolveSolarPalette", () => {
  it("resolves all six solar phases in both light and dark modes", () => {
    const sampleDate = new Date("2026-06-01T14:30:00");
    for (let i = 0; i < SOLAR_PHASE_COUNT; i += 1) {
      for (const isDark of [false, true]) {
        const resolved = resolveSolarPalette(sampleDate, isDark, i);
        expect(resolved.palette).toHaveLength(5);
        for (const key of REQUIRED_VARS) {
          expect(resolved.vars[key], `phase ${i} (${isDark}) missing ${key}`).toBeTruthy();
        }
      }
    }
  });

  it("interpolates solar palette across midnight wrap cleanly", () => {
    const hours = ["00:30", "05:00", "13:00", "23:30"];
    for (const hhmm of hours) {
      const date = new Date(`2026-06-01T${hhmm}:00`);
      const dark = resolveSolarPalette(date, true);
      const light = resolveSolarPalette(date, false);
      expect(dark.palette).toHaveLength(5);
      expect(light.palette).toHaveLength(5);
      expect(dark.vars["--paper"]).toBeTruthy();
      expect(light.vars["--paper"]).toBeTruthy();
    }
  });

  it("cycles through all solar phases", () => {
    const sampleDate = new Date("2026-06-01T09:00:00");
    let cur: number | null = null;
    const seen = new Set<number>();
    for (let i = 0; i < SOLAR_PHASE_COUNT; i += 1) {
      cur = nextSolarPhaseIndex(cur, sampleDate);
      seen.add(cur);
    }
    expect(seen.size).toBe(SOLAR_PHASE_COUNT);
  });
});

describe("BACKGROUND_PRESETS", () => {
  it("defines a valid field function and does not redeclare uniforms", () => {
    expect(BACKGROUND_PRESETS).toHaveLength(BACKGROUND_IDS.length);
    for (const preset of BACKGROUND_PRESETS) {
      expect(preset.field).toContain("float field(vec2 uv, vec2 res, float t)");
      for (const uniform of RESERVED_UNIFORMS) {
        expect(preset.field).not.toMatch(new RegExp(`\\buniform\\s+\\w+\\s+${uniform}\\b`));
        expect(preset.field).not.toMatch(new RegExp(`\\bfloat\\s+${uniform}\\b`));
      }
    }
  });

  it("cycles through all background IDs", () => {
    let cur: BackgroundId = BACKGROUND_IDS[0];
    const seen = new Set<string>([cur]);
    for (let i = 1; i < BACKGROUND_IDS.length; i += 1) {
      cur = nextBackgroundId(cur);
      seen.add(cur);
    }
    expect(seen.size).toBe(BACKGROUND_IDS.length);
    expect(nextBackgroundId(cur)).toBe(BACKGROUND_IDS[0]);
  });
});
