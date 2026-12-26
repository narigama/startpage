import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, FormEvent } from "react";
import { ArrowDown, ArrowUp, Download, Plus, Trash2, Upload, X } from "lucide-react";

import { BACKGROUND_PRESETS } from "@/lib/backgrounds";
import type { BackgroundId } from "@/lib/backgrounds";
import { hairlineMaskStyle, hoverMaskStyle } from "@/lib/dither-ui";
import {
  DITHER_CELL_SIZES,
  exportPrefsJson,
  normalizeLinkUrl,
  parseImportedPrefs,
} from "@/lib/prefs";
import type {
  ClockFormat,
  DitherCellSize,
  QuickLink,
  SavedLocation,
  StartPagePrefs,
  TempUnit,
  ThemeMode,
} from "@/lib/prefs";
import { searchCities } from "@/lib/weather";
import type { CitySearchResult } from "@/lib/weather";

export interface SettingsDrawerProps {
  open: boolean;
  prefs: StartPagePrefs;
  autoFocusCity: boolean;
  onClose: () => void;
  onUpdatePrefs: (next: StartPagePrefs) => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
}

function Divider({ style, height }: { style: CSSProperties; height: number }) {
  return (
    <div
      className="relative w-full my-4 overflow-hidden"
      style={{ height: `${height}px` }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[var(--ink)]" style={style} />
    </div>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

function SegmentedGroup<T extends string>({
  label,
  value,
  options,
  hoverStyle,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  hoverStyle: CSSProperties;
  onChange: (next: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="grid grid-flow-col auto-cols-fr gap-1 p-1 rounded-[4px] bg-[var(--paper-inset)] border border-[var(--hairline)]"
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(opt.value)}
            className={`group relative overflow-hidden min-h-[32px] px-2.5 rounded-[3px] font-mono text-[12px] transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
              selected
                ? "bg-[var(--ink)] text-[var(--paper)] font-medium border border-[var(--ink)]"
                : "text-[var(--ink-secondary)] hover:text-[var(--ink)] border border-transparent"
            }`}
          >
            {!selected ? (
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
                style={hoverStyle}
              />
            ) : null}
            <span className="relative">{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function SettingsDrawer({
  open,
  prefs,
  autoFocusCity,
  onClose,
  onUpdatePrefs,
  returnFocusRef,
}: SettingsDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const cityInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cityQuery, setCityQuery] = useState("");
  const [cityResults, setCityResults] = useState<CitySearchResult[]>([]);
  const [cityLoading, setCityLoading] = useState(false);
  const [cityError, setCityError] = useState<string | null>(null);
  const [citySearched, setCitySearched] = useState(false);

  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  const [backupStatus, setBackupStatus] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);

  const hairlineStyle = useMemo(
    () => hairlineMaskStyle(prefs.ditherCell, 0.28),
    [prefs.ditherCell],
  );
  const hoverFillStyle = useMemo(
    () => hoverMaskStyle(prefs.ditherCell),
    [prefs.ditherCell],
  );
  const hairlineHeight = Math.max(2, prefs.ditherCell);

  useEffect(() => {
    if (!open) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (autoFocusCity) {
        cityInputRef.current?.focus();
      } else {
        closeBtnRef.current?.focus();
      }
    }, 30);

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", handleKey);
      returnFocusRef.current?.focus();
    };
  }, [open, autoFocusCity, onClose, returnFocusRef]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const trimmed = cityQuery.trim();
    if (trimmed.length < 2) {
      setCityResults([]);
      setCityLoading(false);
      setCityError(null);
      setCitySearched(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setCityLoading(true);
      setCityError(null);
      try {
        const results = await searchCities(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setCityResults(results);
          setCitySearched(true);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setCityError(err instanceof Error ? err.message : "City search failed.");
          setCityResults([]);
          setCitySearched(true);
        }
      } finally {
        if (!controller.signal.aborted) {
          setCityLoading(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [cityQuery, open]);

  const updateTheme = (theme: ThemeMode) => onUpdatePrefs({ ...prefs, theme });
  const updateBackground = (background: BackgroundId) =>
    onUpdatePrefs({ ...prefs, background });
  const updateDitherCell = (ditherCell: DitherCellSize) =>
    onUpdatePrefs({ ...prefs, ditherCell });
  const updateClockFormat = (clockFormat: ClockFormat) =>
    onUpdatePrefs({ ...prefs, clockFormat });
  const toggleSeconds = () =>
    onUpdatePrefs({ ...prefs, showSeconds: !prefs.showSeconds });
  const updateUnit = (tempUnit: TempUnit) => onUpdatePrefs({ ...prefs, tempUnit });

  const selectLocation = (loc: SavedLocation) => {
    onUpdatePrefs({ ...prefs, location: loc });
    setCityQuery("");
    setCityResults([]);
    setCitySearched(false);
    setCityError(null);
  };

  const clearLocation = () => {
    onUpdatePrefs({ ...prefs, location: null });
  };

  const handleAddLink = (event: FormEvent) => {
    event.preventDefault();
    const label = linkLabel.trim();
    if (!label) {
      setLinkError("Enter a label.");
      return;
    }
    const normalized = normalizeLinkUrl(linkUrl);
    if (!normalized) {
      setLinkError("Enter a valid http or https URL.");
      return;
    }
    const newLink: QuickLink = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      label,
      url: normalized,
    };
    onUpdatePrefs({ ...prefs, links: [...prefs.links, newLink] });
    setLinkLabel("");
    setLinkUrl("");
    setLinkError(null);
  };

  const moveLink = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= prefs.links.length) {
      return;
    }
    const next = [...prefs.links];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    onUpdatePrefs({ ...prefs, links: next });
  };

  const deleteLink = (id: string) => {
    onUpdatePrefs({ ...prefs, links: prefs.links.filter((item) => item.id !== id) });
  };

  const handleExport = () => {
    try {
      const json = exportPrefsJson(prefs);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "narigama-startpage-backup.json";
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setBackupStatus({ kind: "ok", text: "Backup exported." });
    } catch {
      setBackupStatus({ kind: "error", text: "Export failed." });
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    try {
      const raw = await file.text();
      const result = parseImportedPrefs(raw);
      if (!result.ok) {
        setBackupStatus({ kind: "error", text: result.error });
        return;
      }
      onUpdatePrefs(result.prefs);
      setBackupStatus({ kind: "ok", text: "Backup imported." });
    } catch {
      setBackupStatus({ kind: "error", text: "Could not read backup file." });
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end ${
        open ? "pointer-events-auto" : "pointer-events-none"
      }`}
      aria-hidden={!open}
      inert={!open}
    >
      <div
        className="fixed inset-0"
        onClick={open ? onClose : undefined}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        className={`relative z-10 flex h-full w-full max-w-[356px] flex-col bg-[var(--paper-lift)] border-l border-[var(--hairline-strong)] overflow-y-auto transition-transform duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3 bg-[var(--paper-lift)] border-b border-[var(--hairline)]">
          <h2 className="font-mono text-[14px] font-medium text-[var(--ink)]">
            Settings
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="group relative overflow-hidden inline-flex h-[36px] w-[36px] items-center justify-center rounded-[4px] text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors duration-150 active:scale-[0.97] cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
              style={hoverFillStyle}
            />
            <X className="relative h-4 w-4" />
          </button>
        </div>

        <div className="px-5 py-4 font-mono">
          {/* Theme */}
          <section aria-labelledby="settings-theme">
            <h3 id="settings-theme" className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
              Theme
            </h3>
            <SegmentedGroup
              label="Theme"
              value={prefs.theme}
              options={[
                { value: "system", label: "System" },
                { value: "light", label: "Light" },
                { value: "dark", label: "Dark" },
              ]}
              hoverStyle={hoverFillStyle}
              onChange={updateTheme}
            />
          </section>

          <Divider style={hairlineStyle} height={hairlineHeight} />

          {/* Background */}
          <section aria-labelledby="settings-background">
            <h3
              id="settings-background"
              className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2"
            >
              Background
            </h3>
            <div role="group" aria-label="Background" className="grid grid-cols-2 gap-1.5">
              {BACKGROUND_PRESETS.map((preset) => {
                const selected = preset.id === prefs.background;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => updateBackground(preset.id)}
                    className={`group relative overflow-hidden flex min-h-[34px] items-center justify-center px-2.5 rounded-[4px] font-mono text-[12px] transition-colors duration-150 active:scale-[0.98] cursor-pointer ${
                      selected
                        ? "bg-[var(--ink)] text-[var(--paper)] font-medium border border-[var(--ink)]"
                        : "bg-[var(--paper)] text-[var(--ink)] border border-[var(--hairline)] hover:border-[var(--hairline-strong)]"
                    }`}
                  >
                    {!selected ? (
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
                        style={hoverFillStyle}
                      />
                    ) : null}
                    <span className="relative truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <Divider style={hairlineStyle} height={hairlineHeight} />

          {/* Pixel size */}
          <section aria-labelledby="settings-pixel-size">
            <h3
              id="settings-pixel-size"
              className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2"
            >
              Pixel size
            </h3>
            <SegmentedGroup
              label="Pixel size"
              value={String(prefs.ditherCell)}
              options={DITHER_CELL_SIZES.map((size) => ({
                value: String(size),
                label: `${size}px`,
              }))}
              hoverStyle={hoverFillStyle}
              onChange={(val) => updateDitherCell(Number(val) as DitherCellSize)}
            />
          </section>

          <Divider style={hairlineStyle} height={hairlineHeight} />

          {/* Clock */}
          <section aria-labelledby="settings-clock">
            <h3 id="settings-clock" className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
              Clock
            </h3>
            <SegmentedGroup
              label="Clock format"
              value={prefs.clockFormat}
              options={[
                { value: "24h", label: "24h" },
                { value: "12h", label: "12h" },
              ]}
              hoverStyle={hoverFillStyle}
              onChange={updateClockFormat}
            />
            <button
              type="button"
              role="switch"
              aria-checked={prefs.showSeconds}
              onClick={toggleSeconds}
              className="group relative overflow-hidden mt-3 flex w-full min-h-[40px] items-center justify-between px-3 rounded-[4px] border border-[var(--hairline)] text-[12px] text-[var(--ink)] transition-colors duration-150 active:scale-[0.98] cursor-pointer"
            >
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"
                style={hoverFillStyle}
              />
              <span className="relative">Show seconds</span>
              <span className="relative text-[var(--ink-secondary)]">
                {prefs.showSeconds ? "On" : "Off"}
              </span>
            </button>
          </section>

          <Divider style={hairlineStyle} height={hairlineHeight} />

          {/* Weather */}
          <section aria-labelledby="settings-weather">
            <h3 id="settings-weather" className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
              Weather
            </h3>
            <SegmentedGroup
              label="Temperature unit"
              value={prefs.tempUnit}
              options={[
                { value: "C", label: "°C" },
                { value: "F", label: "°F" },
              ]}
              hoverStyle={hoverFillStyle}
              onChange={updateUnit}
            />

            {prefs.location ? (
              <div className="mt-3 flex items-center justify-between gap-2 px-3 py-2 rounded-[4px] bg-[var(--paper-inset)] border border-[var(--hairline)]">
                <div className="min-w-0">
                  <p className="text-[12px] text-[var(--ink)] truncate">
                    {prefs.location.name}
                  </p>
                  {(prefs.location.admin1 || prefs.location.country) ? (
                    <p className="text-[11px] text-[var(--ink-muted)] truncate">
                      {[prefs.location.admin1, prefs.location.country]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  onClick={clearLocation}
                  className="group relative overflow-hidden shrink-0 min-h-[36px] px-2.5 rounded-[3px] text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"
                    style={hoverFillStyle}
                  />
                  <span className="relative">Clear</span>
                </button>
              </div>
            ) : null}

            <label htmlFor="city-search" className="block mt-3 text-[11px] text-[var(--ink-muted)] mb-1.5">
              City
            </label>
            <input
              ref={cityInputRef}
              id="city-search"
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Search city..."
              autoComplete="off"
              className="w-full min-h-[36px] px-2.5 rounded-[4px] bg-[var(--paper-inset)] border border-[var(--hairline)] text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--hairline-strong)]"
            />

            {cityLoading ? (
              <p className="mt-2 text-[12px] text-[var(--ink-muted)]">Searching...</p>
            ) : null}
            {cityError ? (
              <p className="mt-2 text-[12px] text-[var(--dither-color-red)]">{cityError}</p>
            ) : null}
            {!cityLoading && !cityError && citySearched && cityResults.length === 0 ? (
              <p className="mt-2 text-[12px] text-[var(--ink-muted)]">No matching cities.</p>
            ) : null}
            {cityResults.length > 0 ? (
              <ul className="mt-2 rounded-[4px] border border-[var(--hairline)] divide-y divide-[var(--hairline)] bg-[var(--paper)]">
                {cityResults.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectLocation(item)}
                      className="group relative overflow-hidden flex w-full min-h-[40px] flex-col items-start justify-center px-3 py-2 text-left cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"
                        style={hoverFillStyle}
                      />
                      <span className="relative text-[12px] text-[var(--ink)]">{item.name}</span>
                      {(item.admin1 || item.country) ? (
                        <span className="relative text-[11px] text-[var(--ink-muted)]">
                          {[item.admin1, item.country].filter(Boolean).join(", ")}
                        </span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>

          <Divider style={hairlineStyle} height={hairlineHeight} />

          {/* Quick links */}
          <section aria-labelledby="settings-links">
            <h3 id="settings-links" className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
              Quick links
            </h3>

            {prefs.links.length > 0 ? (
              <ul className="mb-4 divide-y divide-[var(--hairline)] border border-[var(--hairline)] rounded-[4px] bg-[var(--paper)]">
                {prefs.links.map((link, index) => (
                  <li
                    key={link.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 min-h-[38px]"
                  >
                    <div className="min-w-0">
                      <p className="text-[12px] text-[var(--ink)] truncate">
                        {index < 9 ? (
                          <span className="text-[var(--ink-muted)] mr-1.5 tabular-nums">
                            {index + 1}
                          </span>
                        ) : null}
                        {link.label}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] truncate">
                        {getHostname(link.url)}
                      </p>
                    </div>
                    <div className="flex items-center shrink-0">
                      <button
                        type="button"
                        aria-label={`Move ${link.label} up`}
                        disabled={index === 0}
                        onClick={() => moveLink(index, -1)}
                        className="group relative overflow-hidden inline-flex h-[32px] w-[32px] items-center justify-center rounded-[3px] text-[var(--ink-secondary)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${link.label} down`}
                        disabled={index === prefs.links.length - 1}
                        onClick={() => moveLink(index, 1)}
                        className="group relative overflow-hidden inline-flex h-[32px] w-[32px] items-center justify-center rounded-[3px] text-[var(--ink-secondary)] hover:text-[var(--ink)] disabled:opacity-30 cursor-pointer disabled:cursor-default"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${link.label}`}
                        onClick={() => deleteLink(link.id)}
                        className="group relative overflow-hidden inline-flex h-[32px] w-[32px] items-center justify-center rounded-[3px] text-[var(--ink-secondary)] hover:text-[var(--dither-color-red)] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}

            <form onSubmit={handleAddLink} className="space-y-2.5">
              <div>
                <label htmlFor="link-label" className="block text-[11px] text-[var(--ink-muted)] mb-1">
                  Label
                </label>
                <input
                  id="link-label"
                  type="text"
                  value={linkLabel}
                  onChange={(e) => {
                    setLinkLabel(e.target.value);
                    if (linkError) setLinkError(null);
                  }}
                  placeholder="GitHub"
                  className="w-full min-h-[36px] px-2.5 rounded-[4px] bg-[var(--paper-inset)] border border-[var(--hairline)] text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
              <div>
                <label htmlFor="link-url" className="block text-[11px] text-[var(--ink-muted)] mb-1">
                  URL
                </label>
                <input
                  id="link-url"
                  type="text"
                  value={linkUrl}
                  onChange={(e) => {
                    setLinkUrl(e.target.value);
                    if (linkError) setLinkError(null);
                  }}
                  placeholder="github.com"
                  className="w-full min-h-[36px] px-2.5 rounded-[4px] bg-[var(--paper-inset)] border border-[var(--hairline)] text-[13px] text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
              </div>
              {linkError ? (
                <p className="text-[12px] text-[var(--dither-color-red)]">{linkError}</p>
              ) : null}
              <button
                type="submit"
                className="group relative overflow-hidden inline-flex w-full min-h-[36px] items-center justify-center gap-2 rounded-[4px] border border-[var(--hairline-strong)] text-[12px] font-medium text-[var(--ink)] transition-transform duration-150 active:scale-[0.98] cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"
                  style={hoverFillStyle}
                />
                <Plus className="relative h-3.5 w-3.5" />
                <span className="relative">Add link</span>
              </button>
            </form>
          </section>

          <Divider style={hairlineStyle} height={hairlineHeight} />

          {/* Backup */}
          <section aria-labelledby="settings-backup" className="pb-6">
            <h3 id="settings-backup" className="text-[12px] font-medium text-[var(--ink-secondary)] mb-2">
              Backup
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="group relative overflow-hidden inline-flex min-h-[36px] items-center justify-center gap-2 rounded-[4px] border border-[var(--hairline)] text-[12px] text-[var(--ink)] transition-transform duration-150 active:scale-[0.98] cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"
                  style={hoverFillStyle}
                />
                <Download className="relative h-3.5 w-3.5" />
                <span className="relative">Export JSON</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="group relative overflow-hidden inline-flex min-h-[36px] items-center justify-center gap-2 rounded-[4px] border border-[var(--hairline)] text-[12px] text-[var(--ink)] transition-transform duration-150 active:scale-[0.98] cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 pointer-events-none"
                  style={hoverFillStyle}
                />
                <Upload className="relative h-3.5 w-3.5" />
                <span className="relative">Import JSON</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
            {backupStatus ? (
              <p
                className={`mt-2.5 text-[12px] ${
                  backupStatus.kind === "error"
                    ? "text-[var(--dither-color-red)]"
                    : "text-[var(--ink-secondary)]"
                }`}
              >
                {backupStatus.text}
              </p>
            ) : null}
          </section>
        </div>
      </aside>
    </div>
  );
}
