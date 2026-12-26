import { useMemo } from "react";

import { hairlineMaskStyle, hoverMaskStyle } from "@/lib/dither-ui";
import type { SavedLocation } from "@/lib/prefs";
import { describeWmoCode } from "@/lib/weather";
import type { WeatherSnapshot } from "@/lib/weather";

export interface WeatherStripProps {
  location: SavedLocation | null;
  weather: WeatherSnapshot | null;
  loading: boolean;
  error: string | null;
  ditherCell: number;
  onOpenLocationSettings: () => void;
  onRetry: () => void;
}

export function WeatherStrip({
  location,
  weather,
  loading,
  error,
  ditherCell,
  onOpenLocationSettings,
  onRetry,
}: WeatherStripProps) {
  const hairlineStyle = useMemo(
    () => hairlineMaskStyle(ditherCell, 0.32),
    [ditherCell],
  );
  const hoverFillStyle = useMemo(() => hoverMaskStyle(ditherCell), [ditherCell]);
  const hairlineHeight = Math.max(2, ditherCell);

  return (
    <div
      className="wave-glyph mt-4 flex flex-col items-center"
      style={{ animationDelay: "260ms" }}
    >
      <div
        className="relative w-20 mx-auto mb-3.5 overflow-hidden"
        style={{ height: `${hairlineHeight}px` }}
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[var(--ink)]" style={hairlineStyle} />
      </div>

      {!location ? (
        <button
          type="button"
          onClick={onOpenLocationSettings}
          className="group relative overflow-hidden inline-flex items-center justify-center min-h-[36px] px-3.5 rounded-[4px] font-mono text-[13px] text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors duration-150 active:scale-[0.98] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
            style={hoverFillStyle}
          />
          <span className="relative">Set location</span>
        </button>
      ) : weather ? (
        <button
          type="button"
          onClick={onOpenLocationSettings}
          className="group relative overflow-hidden flex flex-col items-center justify-center min-h-[40px] px-3.5 py-1 rounded-[4px] font-mono text-center transition-transform duration-150 active:scale-[0.98] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
            style={hoverFillStyle}
          />
          <span className="relative text-[13px] text-[var(--ink)] tabular-nums">
            {weather.temperature}° · {describeWmoCode(weather.weatherCode).label} · H{" "}
            {weather.tempMax}° L {weather.tempMin}°
          </span>
          <span className="relative mt-0.5 text-[12px] text-[var(--ink-muted)]">
            {location.name}
          </span>
        </button>
      ) : error ? (
        <button
          type="button"
          onClick={onRetry}
          className="group relative overflow-hidden inline-flex items-center justify-center min-h-[36px] px-3.5 rounded-[4px] font-mono text-[13px] text-[var(--ink-secondary)] hover:text-[var(--ink)] transition-colors duration-150 active:scale-[0.98] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
            style={hoverFillStyle}
          />
          <span className="relative">Weather unavailable · Retry</span>
        </button>
      ) : loading ? (
        <div className="min-h-[44px] flex items-center justify-center font-mono text-[12px] text-[var(--ink-muted)]">
          Loading {location.name}...
        </div>
      ) : (
        <div className="min-h-[44px]" />
      )}
    </div>
  );
}
