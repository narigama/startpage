import type { SavedLocation, TempUnit } from "@/lib/prefs";

export const WEATHER_CACHE_KEY = "narigama.weather.v1";
export const WEATHER_TTL_MS = 15 * 60 * 1000;

export interface CitySearchResult extends SavedLocation {}

export interface WeatherSnapshot {
  locationId: number;
  unit: TempUnit;
  fetchedAt: number;
  temperature: number;
  tempMax: number;
  tempMin: number;
  weatherCode: number;
  cloudCover: number;
  precipitation: number;
  isDay: boolean;
  sunrise: string | null;
  sunset: string | null;
}

export interface WmoDescription {
  label: string;
  cloudBias: number;
  rain: number;
  fog: number;
}

export interface SkyUniforms {
  [key: string]: number;
  hzDaylight: number;
  hzCloud: number;
  hzRain: number;
  hzFog: number;
  hzSunX: number;
  hzSunY: number;
  hzMaxTone: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

export function describeWmoCode(code: number): WmoDescription {
  if (code === 0) return { label: "Clear", cloudBias: 0.05, rain: 0, fog: 0 };
  if (code === 1) return { label: "Mostly clear", cloudBias: 0.18, rain: 0, fog: 0 };
  if (code === 2) return { label: "Partly cloudy", cloudBias: 0.48, rain: 0, fog: 0 };
  if (code === 3) return { label: "Overcast", cloudBias: 0.88, rain: 0, fog: 0.08 };
  if (code === 45 || code === 48) return { label: "Fog", cloudBias: 0.65, rain: 0, fog: 0.88 };
  if (code >= 51 && code <= 57) return { label: "Drizzle", cloudBias: 0.78, rain: 0.42, fog: 0.25 };
  if (code >= 61 && code <= 67) return { label: "Rain", cloudBias: 0.88, rain: 0.78, fog: 0.2 };
  if (code >= 71 && code <= 77) return { label: "Snow", cloudBias: 0.85, rain: 0.55, fog: 0.32 };
  if (code >= 80 && code <= 82) return { label: "Showers", cloudBias: 0.76, rain: 0.7, fog: 0.15 };
  if (code >= 85 && code <= 86) return { label: "Snow showers", cloudBias: 0.84, rain: 0.6, fog: 0.28 };
  if (code >= 95 && code <= 99) return { label: "Thunderstorm", cloudBias: 0.96, rain: 0.95, fog: 0.22 };
  return { label: "Clear", cloudBias: 0.28, rain: 0, fog: 0.1 };
}

function parseLocalIsoMinutes(iso: string | null): number | null {
  if (!iso) {
    return null;
  }
  const match = iso.match(/T(\d{2}):(\d{2})/);
  if (!match) {
    return null;
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }
  return hours * 60 + minutes;
}

export function computeSkyUniforms(
  now: Date,
  weather: WeatherSnapshot | null,
  isDark: boolean,
): SkyUniforms {
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const sunriseMinutes = weather ? parseLocalIsoMinutes(weather.sunrise) : null;
  const sunsetMinutes = weather ? parseLocalIsoMinutes(weather.sunset) : null;

  let progress = nowMinutes / 1440;
  let daylight: number;

  if (
    sunriseMinutes !== null &&
    sunsetMinutes !== null &&
    sunsetMinutes > sunriseMinutes
  ) {
    if (nowMinutes >= sunriseMinutes && nowMinutes <= sunsetMinutes) {
      progress = (nowMinutes - sunriseMinutes) / (sunsetMinutes - sunriseMinutes);
      daylight = Math.sin(progress * Math.PI);
    } else {
      const distFromEdge =
        nowMinutes < sunriseMinutes
          ? sunriseMinutes - nowMinutes
          : nowMinutes - sunsetMinutes;
      daylight = Math.max(0, 0.18 - distFromEdge / 240);
      progress = nowMinutes < sunriseMinutes ? 0.08 : 0.92;
    }
  } else {
    daylight = clamp01(Math.sin(((nowMinutes - 360) / 720) * Math.PI));
    progress = clamp01((nowMinutes - 360) / 720);
  }

  const hzSunX = clamp01(0.15 + progress * 0.7);
  const hzSunY = clamp01(0.28 + Math.sin(progress * Math.PI) * 0.54);
  const hzDaylight = clamp01(daylight);
  const hzMaxTone = clamp01(isDark ? 0.94 : 0.78);

  if (!weather) {
    return {
      hzDaylight,
      hzCloud: 0.28,
      hzRain: 0,
      hzFog: 0.12,
      hzSunX,
      hzSunY,
      hzMaxTone,
    };
  }

  const wmo = describeWmoCode(weather.weatherCode);
  const cloudFromApi = clamp01(weather.cloudCover / 100);
  const hzCloud = clamp01(Math.max(cloudFromApi, wmo.cloudBias * 0.85));
  const rainFromPrecip = weather.precipitation > 0 ? clamp01(0.25 + weather.precipitation / 6) : 0;
  const hzRain = clamp01(Math.max(wmo.rain, rainFromPrecip));
  const hzFog = clamp01(wmo.fog);

  return {
    hzDaylight,
    hzCloud,
    hzRain,
    hzFog,
    hzSunX,
    hzSunY,
    hzMaxTone,
  };
}

export function isWeatherFresh(snapshot: WeatherSnapshot | null, nowMs = Date.now()): boolean {
  if (!snapshot) {
    return false;
  }
  return nowMs - snapshot.fetchedAt < WEATHER_TTL_MS && nowMs >= snapshot.fetchedAt;
}

export function loadCachedWeather(locationId: number, unit: TempUnit): WeatherSnapshot | null {
  try {
    const raw = window.localStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) {
      return null;
    }
    const snap = parsed as WeatherSnapshot;
    if (
      snap.locationId !== locationId ||
      snap.unit !== unit ||
      typeof snap.fetchedAt !== "number" ||
      typeof snap.temperature !== "number" ||
      typeof snap.tempMax !== "number" ||
      typeof snap.tempMin !== "number" ||
      typeof snap.weatherCode !== "number"
    ) {
      return null;
    }
    return snap;
  } catch {
    return null;
  }
}

export function saveCachedWeather(snapshot: WeatherSnapshot): void {
  try {
    window.localStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage failures.
  }
}

interface GeocodingResponse {
  results?: Array<{
    id: number;
    name: string;
    admin1?: string;
    country?: string;
    latitude: number;
    longitude: number;
  }>;
}

export async function searchCities(
  query: string,
  signal?: AbortSignal,
): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return [];
  }
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`City search failed (${response.status})`);
  }
  const data = (await response.json()) as GeocodingResponse;
  if (!Array.isArray(data.results)) {
    return [];
  }
  return data.results.map((item) => ({
    id: item.id,
    name: item.name,
    admin1: item.admin1,
    country: item.country,
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

interface ForecastResponse {
  current?: {
    temperature_2m?: number;
    weather_code?: number;
    cloud_cover?: number;
    is_day?: number;
    precipitation?: number;
  };
  daily?: {
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
}

export async function fetchWeather(
  loc: SavedLocation,
  unit: TempUnit,
  signal?: AbortSignal,
): Promise<WeatherSnapshot> {
  const tempParam = unit === "F" ? "fahrenheit" : "celsius";
  const url =
    `https://api.open-meteo.com/v1/forecast` +
    `?latitude=${encodeURIComponent(String(loc.latitude))}` +
    `&longitude=${encodeURIComponent(String(loc.longitude))}` +
    `&current=temperature_2m,weather_code,cloud_cover,is_day,precipitation` +
    `&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset` +
    `&timezone=auto&forecast_days=1&temperature_unit=${tempParam}`;

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(`Weather request failed (${response.status})`);
  }
  const data = (await response.json()) as ForecastResponse;
  const current = data.current;
  const daily = data.daily;
  if (
    !current ||
    typeof current.temperature_2m !== "number" ||
    typeof current.weather_code !== "number"
  ) {
    throw new Error("Incomplete weather response");
  }

  return {
    locationId: loc.id,
    unit,
    fetchedAt: Date.now(),
    temperature: Math.round(current.temperature_2m),
    tempMax: Math.round(daily?.temperature_2m_max?.[0] ?? current.temperature_2m),
    tempMin: Math.round(daily?.temperature_2m_min?.[0] ?? current.temperature_2m),
    weatherCode: current.weather_code,
    cloudCover: typeof current.cloud_cover === "number" ? current.cloud_cover : 30,
    precipitation: typeof current.precipitation === "number" ? current.precipitation : 0,
    isDay: current.is_day === 1,
    sunrise: daily?.sunrise?.[0] ?? null,
    sunset: daily?.sunset?.[0] ?? null,
  };
}
