import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";

import { ClockDisplay } from "@/components/ClockDisplay";
import { HorizonBackdrop } from "@/components/HorizonBackdrop";
import { QuickLinksBar } from "@/components/QuickLinksBar";
import { SettingsDrawer } from "@/components/SettingsDrawer";
import { WeatherStrip } from "@/components/WeatherStrip";
import { nextBackgroundId } from "@/lib/backgrounds";
import { hoverMaskStyle } from "@/lib/dither-ui";
import { applyTheme, loadPrefs, resolveIsDark, savePrefs } from "@/lib/prefs";
import type { StartPagePrefs } from "@/lib/prefs";
import { applyColorSchemeVars, nextSolarPhaseIndex, resolveSolarPalette } from "@/lib/themes";
import {
  computeSkyUniforms,
  fetchWeather,
  isWeatherFresh,
  loadCachedWeather,
  saveCachedWeather,
  WEATHER_TTL_MS,
} from "@/lib/weather";
import type { WeatherSnapshot } from "@/lib/weather";

export default function App() {
  const [prefs, setPrefs] = useState<StartPagePrefs>(() => loadPrefs());
  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(prefs.theme));
  const [phaseIndex, setPhaseIndex] = useState<number | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [focusCityInput, setFocusCityInput] = useState(false);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [skyNow, setSkyNow] = useState(() => new Date());

  const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);

  const handleUpdatePrefs = useCallback((next: StartPagePrefs) => {
    setPrefs(next);
    savePrefs(next);
  }, []);

  useEffect(() => {
    return applyTheme(prefs.theme, setIsDark);
  }, [prefs.theme]);

  // Recompute solar position every 15 seconds (matching narigama.dev).
  useEffect(() => {
    const id = window.setInterval(() => setSkyNow(new Date()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  // Load cached weather and refresh when stale or on 15-minute cadence.
  useEffect(() => {
    const loc = prefs.location;
    if (!loc) {
      setWeather(null);
      setWeatherLoading(false);
      setWeatherError(null);
      return;
    }

    const cached = loadCachedWeather(loc.id, prefs.tempUnit);
    setWeather(cached);
    setWeatherError(null);

    const controller = new AbortController();

    const load = async (force: boolean) => {
      if (!force && isWeatherFresh(cached)) {
        return;
      }
      setWeatherLoading(true);
      try {
        const fresh = await fetchWeather(loc, prefs.tempUnit, controller.signal);
        if (!controller.signal.aborted) {
          setWeather(fresh);
          setWeatherError(null);
          saveCachedWeather(fresh);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setWeatherError(err instanceof Error ? err.message : "Weather unavailable");
        }
      } finally {
        if (!controller.signal.aborted) {
          setWeatherLoading(false);
        }
      }
    };

    void load(refreshTick > 0);
    const interval = window.setInterval(() => {
      void load(true);
    }, WEATHER_TTL_MS);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [prefs.location, prefs.tempUnit, refreshTick]);

  const openSettings = useCallback((autoFocusCity = false) => {
    setFocusCityInput(autoFocusCity);
    setSettingsOpen(true);
  }, []);

  const closeSettings = useCallback(() => {
    setSettingsOpen(false);
    setFocusCityInput(false);
  }, []);

  // Global keyboard shortcuts: "," settings, "b" background, "c" color scheme, "1"-"9" links.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target?.isContentEditable) {
        return;
      }

      if (event.key === ",") {
        event.preventDefault();
        openSettings(false);
        return;
      }

      if (event.key === "b" || event.key === "B") {
        event.preventDefault();
        handleUpdatePrefs({ ...prefs, background: nextBackgroundId(prefs.background) });
        return;
      }

      if (event.key === "c" || event.key === "C") {
        event.preventDefault();
        setPhaseIndex((cur) => nextSolarPhaseIndex(cur, new Date()));
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        const index = Number(event.key) - 1;
        const link = prefs.links[index];
        if (link) {
          window.location.assign(link.url);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [settingsOpen, openSettings, handleUpdatePrefs, prefs]);

  const resolvedPalette = useMemo(
    () => resolveSolarPalette(skyNow, isDark, phaseIndex),
    [skyNow, isDark, phaseIndex],
  );

  useLayoutEffect(() => {
    applyColorSchemeVars(resolvedPalette.vars);
  }, [resolvedPalette]);

  const skyUniforms = useMemo(
    () => computeSkyUniforms(skyNow, weather, isDark),
    [skyNow, weather, isDark],
  );

  const hoverFillStyle = useMemo(
    () => hoverMaskStyle(prefs.ditherCell),
    [prefs.ditherCell],
  );

  return (
    <div className="relative isolate min-h-dvh">
      <HorizonBackdrop
        background={prefs.background}
        cell={prefs.ditherCell}
        palette={resolvedPalette.palette}
        uniforms={skyUniforms}
      />

      <header className="fixed top-0 right-0 z-20 p-4">
        <button
          ref={settingsTriggerRef}
          type="button"
          onClick={() => openSettings(false)}
          aria-label="Settings"
          title="Settings (,)"
          style={{ animationDelay: "360ms" }}
          className="wave-glyph theme-transition group relative overflow-hidden inline-flex h-[40px] w-[40px] items-center justify-center rounded-[4px] bg-[var(--paper)]/88 border border-[var(--hairline)] text-[var(--ink-secondary)] hover:text-[var(--ink)] active:scale-[0.97] cursor-pointer"
        >
          <span
            aria-hidden="true"
            className="absolute inset-0 bg-[var(--ink)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-150 pointer-events-none"
            style={hoverFillStyle}
          />
          <SlidersHorizontal className="relative h-4 w-4" />
        </button>
      </header>

      <main className="relative z-10 min-h-dvh flex flex-col items-center justify-center px-6">
        <ClockDisplay format={prefs.clockFormat} showSeconds={prefs.showSeconds} />
        <WeatherStrip
          location={prefs.location}
          weather={weather}
          loading={weatherLoading}
          error={weatherError}
          ditherCell={prefs.ditherCell}
          onOpenLocationSettings={() => openSettings(true)}
          onRetry={() => setRefreshTick((t) => t + 1)}
        />
      </main>

      <QuickLinksBar links={prefs.links} ditherCell={prefs.ditherCell} />

      <SettingsDrawer
        open={settingsOpen}
        prefs={prefs}
        autoFocusCity={focusCityInput}
        onClose={closeSettings}
        onUpdatePrefs={handleUpdatePrefs}
        returnFocusRef={settingsTriggerRef}
      />
    </div>
  );
}
