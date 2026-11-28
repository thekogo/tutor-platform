import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_PREFERENCES,
  getPreferences,
  parse,
  preferencesBootScript,
  resetPreferences,
  resolveTheme,
  setPreferences,
  STORAGE_KEY,
} from "./preferences";

function mockSystemDark(dark: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({ matches: dark, addEventListener: vi.fn(), removeEventListener: vi.fn() }),
  );
}

describe("parse", () => {
  it.each([null, "", "not json", "42", "null"])("falls back to defaults for %j", (raw) => {
    expect(parse(raw)).toEqual(DEFAULT_PREFERENCES);
  });

  it("keeps valid fields and replaces only the invalid ones", () => {
    expect(parse(JSON.stringify({ theme: "dark", font: "comic-sans", fontSize: "xl" }))).toEqual({
      theme: "dark",
      font: DEFAULT_PREFERENCES.font,
      fontSize: "xl",
    });
  });
});

describe("resolveTheme", () => {
  it("follows the OS only for system", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("sepia", true)).toBe("sepia");
  });
});

describe("setPreferences", () => {
  beforeEach(() => {
    mockSystemDark(false);
    localStorage.clear();
  });
  afterEach(() => {
    resetPreferences();
    vi.unstubAllGlobals();
  });

  it("persists, applies to <html> and merges partial updates", () => {
    setPreferences({ theme: "dark" });
    setPreferences({ fontSize: "lg" });

    expect(getPreferences()).toEqual({ ...DEFAULT_PREFERENCES, theme: "dark", fontSize: "lg" });
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!)).toMatchObject({ theme: "dark", fontSize: "lg" });
    const { dataset } = document.documentElement;
    expect(dataset.theme).toBe("dark");
    expect(dataset.fontSize).toBe("lg");
    expect(dataset.font).toBe(DEFAULT_PREFERENCES.font);
  });
});

describe("preferencesBootScript", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

  function boot() {
    const root = document.documentElement;
    delete root.dataset.theme;
    delete root.dataset.font;
    delete root.dataset.fontSize;
    new Function(preferencesBootScript)();
    return { ...root.dataset };
  }

  it("applies stored preferences, resolving system against the OS", () => {
    mockSystemDark(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: "system", font: "sarabun", fontSize: "sm" }));
    expect(boot()).toMatchObject({ theme: "dark", font: "sarabun", fontSize: "sm" });
  });

  it("matches parse() on bad input", () => {
    mockSystemDark(false);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ theme: "neon", font: 3 }));
    const p = parse(localStorage.getItem(STORAGE_KEY));
    expect(boot()).toMatchObject({ theme: resolveTheme(p.theme, false), font: p.font, fontSize: p.fontSize });
  });
});
