import { describe, expect, it } from "vitest";

import {
  computeSkyUniforms,
  describeWmoCode,
  isWeatherFresh,
  WEATHER_TTL_MS,
} from "../weather";
import type { SkyUniforms, WeatherSnapshot } from "../weather";

function expectInUnitInterval(uniforms: SkyUniforms) {
  for (const [key, value] of Object.entries(uniforms)) {
    expect(value, `${key} should be >= 0`).toBeGreaterThanOrEqual(0);
    expect(value, `${key} should be <= 1`).toBeLessThanOrEqual(1);
  }
}

describe("describeWmoCode", () => {
  it("maps standard WMO codes to concise labels", () => {
    expect(describeWmoCode(0).label).toBe("Clear");
    expect(describeWmoCode(2).label).toBe("Partly cloudy");
    expect(describeWmoCode(3).label).toBe("Overcast");
    expect(describeWmoCode(45).label).toBe("Fog");
    expect(describeWmoCode(53).label).toBe("Drizzle");
    expect(describeWmoCode(61).label).toBe("Rain");
    expect(describeWmoCode(73).label).toBe("Snow");
    expect(describeWmoCode(80).label).toBe("Showers");
    expect(describeWmoCode(95).label).toBe("Thunderstorm");
  });
});

describe("computeSkyUniforms", () => {
  const baseWeather: WeatherSnapshot = {
    locationId: 1,
    unit: "C",
    fetchedAt: 1000,
    temperature: 14,
    tempMax: 18,
    tempMin: 9,
    weatherCode: 2,
    cloudCover: 45,
    precipitation: 0,
    isDay: true,
    sunrise: "2026-06-01T05:30",
    sunset: "2026-06-01T21:00",
  };

  it("keeps all uniforms inside [0, 1] without weather data", () => {
    const noon = new Date("2026-06-01T12:00:00");
    const midnight = new Date("2026-06-01T00:00:00");

    const dayUniforms = computeSkyUniforms(noon, null, false);
    const nightUniforms = computeSkyUniforms(midnight, null, true);

    expectInUnitInterval(dayUniforms);
    expectInUnitInterval(nightUniforms);
    expect(dayUniforms.hzDaylight).toBeGreaterThan(nightUniforms.hzDaylight);
    expect(dayUniforms.hzMaxTone).toBe(0.78);
    expect(nightUniforms.hzMaxTone).toBe(0.94);
  });

  it("keeps all uniforms inside [0, 1] during storms and night", () => {
    const storm: WeatherSnapshot = {
      ...baseWeather,
      weatherCode: 99,
      cloudCover: 100,
      precipitation: 18,
      isDay: false,
    };

    const morning = computeSkyUniforms(new Date("2026-06-01T09:00:00"), storm, false);
    const lateNight = computeSkyUniforms(new Date("2026-06-01T23:30:00"), storm, true);

    expectInUnitInterval(morning);
    expectInUnitInterval(lateNight);
    expect(morning.hzRain).toBeGreaterThan(0.9);
    expect(morning.hzCloud).toBe(1);
    expect(lateNight.hzDaylight).toBeLessThan(0.15);
  });
});

describe("isWeatherFresh", () => {
  const snap: WeatherSnapshot = {
    locationId: 1,
    unit: "C",
    fetchedAt: 1_000_000,
    temperature: 10,
    tempMax: 12,
    tempMin: 6,
    weatherCode: 0,
    cloudCover: 0,
    precipitation: 0,
    isDay: true,
    sunrise: null,
    sunset: null,
  };

  it("respects the 15-minute TTL boundary", () => {
    expect(isWeatherFresh(null, 1_000_000)).toBe(false);
    expect(isWeatherFresh(snap, 1_000_000)).toBe(true);
    expect(isWeatherFresh(snap, 1_000_000 + WEATHER_TTL_MS - 1)).toBe(true);
    expect(isWeatherFresh(snap, 1_000_000 + WEATHER_TTL_MS)).toBe(false);
    expect(isWeatherFresh(snap, 999_999)).toBe(false);
  });
});
