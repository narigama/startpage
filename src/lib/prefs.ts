import { BACKGROUND_IDS } from "@/lib/backgrounds";
import type { BackgroundId } from "@/lib/backgrounds";

export const PREFS_STORAGE_KEY = "narigama.prefs.v1";

export const DITHER_CELL_SIZES = [1, 2, 3, 4] as const;
export type DitherCellSize = (typeof DITHER_CELL_SIZES)[number];

export type ThemeMode = "system" | "light" | "dark";
export type ClockFormat = "24h" | "12h";
export type TempUnit = "C" | "F";

export interface SavedLocation {
  id: number;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface QuickLink {
  id: string;
  label: string;
  url: string;
}

export interface StartPagePrefs {
  theme: ThemeMode;
  background: BackgroundId;
  ditherCell: DitherCellSize;
  clockFormat: ClockFormat;
  showSeconds: boolean;
  tempUnit: TempUnit;
  location: SavedLocation | null;
  links: QuickLink[];
}

export const DEFAULT_PREFS: StartPagePrefs = {
  theme: "system",
  background: "silk",
  ditherCell: 1,
  clockFormat: "24h",
  showSeconds: false,
  tempUnit: "C",
  location: null,
  links: [],
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/**
 * Normalizes user-entered URLs and restricts protocols to http: and https:.
 * Returns null for empty, malformed, or unsafe URLs.
 */
export function normalizeLinkUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const hasScheme = /^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function sanitizeLocation(value: unknown): SavedLocation | null {
  if (!isRecord(value)) {
    return null;
  }
  const { id, name, admin1, country, latitude, longitude } = value;
  if (
    !isFiniteNumber(id) ||
    typeof name !== "string" ||
    !name.trim() ||
    !isFiniteNumber(latitude) ||
    !isFiniteNumber(longitude)
  ) {
    return null;
  }
  return {
    id,
    name: name.trim(),
    ...(typeof admin1 === "string" && admin1.trim() ? { admin1: admin1.trim() } : {}),
    ...(typeof country === "string" && country.trim() ? { country: country.trim() } : {}),
    latitude,
    longitude,
  };
}

function sanitizeLinks(value: unknown): QuickLink[] {
  if (!Array.isArray(value)) {
    return [];
  }
  const result: QuickLink[] = [];
  for (let i = 0; i < value.length; i += 1) {
    const entry = value[i];
    if (!isRecord(entry)) {
      continue;
    }
    const url = typeof entry.url === "string" ? normalizeLinkUrl(entry.url) : null;
    const label = typeof entry.label === "string" ? entry.label.trim() : "";
    if (!url || !label) {
      continue;
    }
    const id =
      typeof entry.id === "string" && entry.id.trim()
        ? entry.id.trim()
        : `link-${i}-${Date.now()}`;
    result.push({ id, label, url });
  }
  return result;
}

function sanitizePrefsObject(value: Record<string, unknown>): StartPagePrefs {
  const theme: ThemeMode =
    value.theme === "light" || value.theme === "dark" || value.theme === "system"
      ? value.theme
      : DEFAULT_PREFS.theme;
  const background: BackgroundId =
    typeof value.background === "string" &&
    (BACKGROUND_IDS as readonly string[]).includes(value.background)
      ? (value.background as BackgroundId)
      : DEFAULT_PREFS.background;
  const ditherCell: DitherCellSize =
    typeof value.ditherCell === "number" &&
    (DITHER_CELL_SIZES as readonly number[]).includes(value.ditherCell)
      ? (value.ditherCell as DitherCellSize)
      : DEFAULT_PREFS.ditherCell;
  const clockFormat: ClockFormat =
    value.clockFormat === "12h" || value.clockFormat === "24h"
      ? value.clockFormat
      : DEFAULT_PREFS.clockFormat;
  const showSeconds =
    typeof value.showSeconds === "boolean" ? value.showSeconds : DEFAULT_PREFS.showSeconds;
  const tempUnit: TempUnit =
    value.tempUnit === "F" || value.tempUnit === "C" ? value.tempUnit : DEFAULT_PREFS.tempUnit;

  return {
    theme,
    background,
    ditherCell,
    clockFormat,
    showSeconds,
    tempUnit,
    location: sanitizeLocation(value.location),
    links: sanitizeLinks(value.links),
  };
}

export function loadPrefs(): StartPagePrefs {
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_PREFS, links: [] };
    }
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return { ...DEFAULT_PREFS, links: [] };
    }
    return sanitizePrefsObject(parsed);
  } catch {
    return { ...DEFAULT_PREFS, links: [] };
  }
}

export function savePrefs(prefs: StartPagePrefs): void {
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota or private-mode failures.
  }
}

export function exportPrefsJson(prefs: StartPagePrefs): string {
  return JSON.stringify(prefs, null, 2);
}

export function parseImportedPrefs(
  rawJson: string,
): { ok: true; prefs: StartPagePrefs } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "File is not valid JSON." };
  }
  if (!isRecord(parsed)) {
    return { ok: false, error: "Backup file must contain a JSON object." };
  }
  return { ok: true, prefs: sanitizePrefsObject(parsed) };
}

export function resolveIsDark(theme: ThemeMode): boolean {
  if (theme === "dark") {
    return true;
  }
  if (theme === "light") {
    return false;
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function applyTheme(theme: ThemeMode, onChange?: (isDark: boolean) => void): () => void {
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  const update = () => {
    const isDark = theme === "dark" || (theme === "system" && media.matches);
    document.documentElement.classList.toggle("dark", isDark);
    onChange?.(isDark);
  };

  update();

  if (theme !== "system") {
    return () => {};
  }

  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
