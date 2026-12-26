import { describe, expect, it } from "vitest";

import {
  DEFAULT_PREFS,
  exportPrefsJson,
  normalizeLinkUrl,
  parseImportedPrefs,
} from "../prefs";
import type { StartPagePrefs } from "../prefs";

describe("normalizeLinkUrl", () => {
  it("adds https:// when no scheme is provided", () => {
    expect(normalizeLinkUrl("github.com")).toBe("https://github.com/");
    expect(normalizeLinkUrl("  news.ycombinator.com/news  ")).toBe(
      "https://news.ycombinator.com/news",
    );
  });

  it("accepts explicit http and https URLs", () => {
    expect(normalizeLinkUrl("http://localhost:3000/app")).toBe(
      "http://localhost:3000/app",
    );
    expect(normalizeLinkUrl("https://example.org/docs")).toBe(
      "https://example.org/docs",
    );
  });

  it("rejects unsafe or malformed URLs", () => {
    expect(normalizeLinkUrl("")).toBeNull();
    expect(normalizeLinkUrl("   ")).toBeNull();
    expect(normalizeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeLinkUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(normalizeLinkUrl("file:///etc/passwd")).toBeNull();
    expect(normalizeLinkUrl("http://")).toBeNull();
  });
});

describe("exportPrefsJson / parseImportedPrefs", () => {
  it("roundtrips valid preferences", () => {
    const sample: StartPagePrefs = {
      theme: "dark",
      background: "silk",
      ditherCell: 2,
      clockFormat: "12h",
      showSeconds: true,
      tempUnit: "F",
      location: {
        id: 2643743,
        name: "London",
        admin1: "England",
        country: "United Kingdom",
        latitude: 51.50853,
        longitude: -0.12574,
      },
      links: [
        { id: "l1", label: "GitHub", url: "https://github.com/" },
        { id: "l2", label: "Docs", url: "https://example.com/docs" },
      ],
    };

    const raw = exportPrefsJson(sample);
    const parsed = parseImportedPrefs(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.prefs).toEqual(sample);
    }
  });

  it("returns an error for invalid JSON or non-object payloads", () => {
    expect(parseImportedPrefs("{broken").ok).toBe(false);
    expect(parseImportedPrefs("[]").ok).toBe(false);
    expect(parseImportedPrefs('"hello"').ok).toBe(false);
    expect(parseImportedPrefs("null").ok).toBe(false);
  });

  it("falls back to safe defaults and drops invalid links", () => {
    const raw = JSON.stringify({
      theme: "neon",
      background: "starfield",
      ditherCell: 99,
      clockFormat: "99h",
      showSeconds: "yes",
      tempUnit: "K",
      location: { id: "bad", name: "Nowhere" },
      links: [
        { id: "ok", label: "Example", url: "example.com" },
        { id: "bad-proto", label: "Evil", url: "javascript:void(0)" },
        { id: "no-label", label: "   ", url: "https://example.com" },
      ],
    });
    const result = parseImportedPrefs(raw);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.prefs.theme).toBe(DEFAULT_PREFS.theme);
      expect(result.prefs.background).toBe(DEFAULT_PREFS.background);
      expect(result.prefs.ditherCell).toBe(DEFAULT_PREFS.ditherCell);
      expect(result.prefs.clockFormat).toBe(DEFAULT_PREFS.clockFormat);
      expect(result.prefs.showSeconds).toBe(false);
      expect(result.prefs.tempUnit).toBe(DEFAULT_PREFS.tempUnit);
      expect(result.prefs.location).toBeNull();
      expect(result.prefs.links).toEqual([
        { id: "ok", label: "Example", url: "https://example.com/" },
      ]);
    }
  });
});
