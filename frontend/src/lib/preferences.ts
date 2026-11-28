/**
 * Display preferences: theme, font family and font size.
 *
 * They are per device (localStorage), not per Learner account: a phone and a
 * desktop often want different sizes, and it keeps them out of the API.
 *
 * They are applied as data attributes on <html> (`data-theme`, `data-font`,
 * `data-font-size`); globals.css does the rest. An inline script in the root
 * layout applies them before first paint, so a page never flashes the wrong
 * theme. Keep that script (`preferencesBootScript`) in step with `parse`.
 */

export const THEMES = ["system", "light", "dark", "sepia"] as const;
export const FONTS = ["plex", "sarabun", "noto-sans", "noto-serif", "system"] as const;
export const FONT_SIZES = ["sm", "md", "lg", "xl"] as const;

export type Theme = (typeof THEMES)[number];
export type ResolvedTheme = Exclude<Theme, "system">;
export type Font = (typeof FONTS)[number];
export type FontSize = (typeof FONT_SIZES)[number];

export type Preferences = { theme: Theme; font: Font; fontSize: FontSize };

export const DEFAULT_PREFERENCES: Preferences = { theme: "system", font: "plex", fontSize: "md" };

export const STORAGE_KEY = "tutor.preferences";

export const THEME_LABEL: Record<Theme, string> = {
  system: "ตามระบบ",
  light: "สว่าง",
  dark: "มืด",
  sepia: "ซีเปีย (ถนอมสายตา)",
};

export const FONT_LABEL: Record<Font, string> = {
  plex: "IBM Plex Sans Thai",
  sarabun: "Sarabun",
  "noto-sans": "Noto Sans Thai",
  "noto-serif": "Noto Serif Thai (มีหัว)",
  system: "ฟอนต์ของเครื่อง",
};

export const FONT_SIZE_LABEL: Record<FontSize, string> = {
  sm: "เล็ก",
  md: "ปกติ",
  lg: "ใหญ่",
  xl: "ใหญ่มาก",
};

const oneOf = <T extends string>(list: readonly T[], v: unknown, fallback: T): T =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : fallback;

/** Parse stored JSON, falling back field by field so one bad value never resets the rest. */
export function parse(raw: string | null): Preferences {
  let v: Record<string, unknown> = {};
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") v = parsed as Record<string, unknown>;
  } catch {
    // Corrupt value: use defaults.
  }
  return {
    theme: oneOf(THEMES, v.theme, DEFAULT_PREFERENCES.theme),
    font: oneOf(FONTS, v.font, DEFAULT_PREFERENCES.font),
    fontSize: oneOf(FONT_SIZES, v.fontSize, DEFAULT_PREFERENCES.fontSize),
  };
}

const prefersDark = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches === true;

export function resolveTheme(theme: Theme, systemDark: boolean = prefersDark()): ResolvedTheme {
  if (theme !== "system") return theme;
  return systemDark ? "dark" : "light";
}

export function applyPreferences(p: Preferences, root: HTMLElement = document.documentElement) {
  root.dataset.theme = resolveTheme(p.theme);
  root.dataset.font = p.font;
  root.dataset.fontSize = p.fontSize;
}

// ---- store ---------------------------------------------------------------

let current: Preferences | null = null;
const listeners = new Set<() => void>();

function read(): Preferences {
  try {
    return parse(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_PREFERENCES; // storage blocked (privacy mode)
  }
}

function emit() {
  listeners.forEach((l) => l());
}

export function getPreferences(): Preferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  current ??= read();
  return current;
}

export function setPreferences(patch: Partial<Preferences>) {
  current = { ...getPreferences(), ...patch };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Not persisted, but still applied for this page.
  }
  applyPreferences(current);
  emit();
}

export function resetPreferences() {
  setPreferences(DEFAULT_PREFERENCES);
}

/**
 * Keeps <html> in step with the OS colour scheme (theme "system") and with
 * changes made in another tab. Returns an unsubscribe function.
 */
export function watchPreferences(): () => void {
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onScheme = () => {
    applyPreferences(getPreferences());
    emit();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    current = parse(e.newValue);
    applyPreferences(current);
    emit();
  };
  mq?.addEventListener("change", onScheme);
  window.addEventListener("storage", onStorage);
  return () => {
    mq?.removeEventListener("change", onScheme);
    window.removeEventListener("storage", onStorage);
  };
}

export function subscribePreferences(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/**
 * Runs inline in <head> before first paint. Must not import anything; keep its
 * validation in step with `parse`.
 */
export const preferencesBootScript = `(function(){try{
var d=${JSON.stringify(DEFAULT_PREFERENCES)},p={};
try{p=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||"{}")||{}}catch(e){}
function o(l,v,f){return l.indexOf(v)>=0?v:f}
var t=o(${JSON.stringify(THEMES)},p.theme,d.theme);
if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
var r=document.documentElement;
r.dataset.theme=t;
r.dataset.font=o(${JSON.stringify(FONTS)},p.font,d.font);
r.dataset.fontSize=o(${JSON.stringify(FONT_SIZES)},p.fontSize,d.fontSize);
}catch(e){}})();`;
