"use client";

import type { ReactNode } from "react";
import { PageHeader } from "@/components/StateViews";
import {
  DEFAULT_PREFERENCES,
  FONT_LABEL,
  FONT_SIZE_LABEL,
  FONT_SIZES,
  FONTS,
  resetPreferences,
  setPreferences,
  THEME_LABEL,
  THEMES,
  type Font,
  type FontSize,
  type Theme,
} from "@/lib/preferences";
import { btn, card, cn } from "@/lib/ui";
import { usePreferences } from "@/lib/use-preferences";

/** Paper / text / accent colours for each theme's swatch. "system" shows light and dark halves. */
const SWATCH: Record<Exclude<Theme, "system">, [string, string, string]> = {
  light: ["#ffffff", "#0f172a", "#1d4ed8"],
  dark: ["#0f172a", "#f1f5f9", "#93c5fd"],
  sepia: ["#fbf6e9", "#3b2f22", "#1d4ed8"],
};

const FONT_FAMILY: Record<Font, string> = {
  plex: "var(--font-thai)",
  sarabun: "var(--font-sarabun)",
  "noto-sans": "var(--font-noto-sans)",
  "noto-serif": "var(--font-noto-serif)",
  system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Leelawadee UI", Tahoma, sans-serif',
};

const SIZE_PREVIEW_PX: Record<FontSize, number> = { sm: 14, md: 16, lg: 18, xl: 20 };

export function SettingsView() {
  const prefs = usePreferences();
  const isDefault =
    prefs.theme === DEFAULT_PREFERENCES.theme &&
    prefs.font === DEFAULT_PREFERENCES.font &&
    prefs.fontSize === DEFAULT_PREFERENCES.fontSize;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="การตั้งค่า"
        description="ปรับธีม ฟอนต์ และขนาดตัวอักษร มีผลทันทีและบันทึกไว้ในอุปกรณ์นี้"
        actions={
          <button type="button" className={btn.secondary} onClick={resetPreferences} disabled={isDefault}>
            คืนค่าเริ่มต้น
          </button>
        }
      />

      <div className="flex flex-col gap-6">
        <OptionGroup legend="ธีม">
          {THEMES.map((t) => (
            <Option key={t} name="theme" checked={prefs.theme === t} onSelect={() => setPreferences({ theme: t })} testId={`theme-${t}`}>
              <ThemeSwatch theme={t} />
              <span className="font-medium">{THEME_LABEL[t]}</span>
            </Option>
          ))}
        </OptionGroup>

        <OptionGroup legend="ฟอนต์">
          {FONTS.map((f) => (
            <Option key={f} name="font" checked={prefs.font === f} onSelect={() => setPreferences({ font: f })} testId={`font-${f}`}>
              <span className="text-lg" style={{ fontFamily: FONT_FAMILY[f] }}>
                กขค ABC 123
              </span>
              <span className="text-sm text-slate-600">{FONT_LABEL[f]}</span>
            </Option>
          ))}
        </OptionGroup>

        <OptionGroup legend="ขนาดตัวอักษร">
          {FONT_SIZES.map((s) => (
            <Option key={s} name="fontSize" checked={prefs.fontSize === s} onSelect={() => setPreferences({ fontSize: s })} testId={`font-size-${s}`}>
              {/* px, not rem, so each option shows its own size whatever is selected. */}
              <span aria-hidden="true" className="leading-none font-semibold" style={{ fontSize: SIZE_PREVIEW_PX[s] * 1.5 }}>
                ก
              </span>
              <span className="text-sm text-slate-600">{FONT_SIZE_LABEL[s]}</span>
            </Option>
          ))}
        </OptionGroup>

        <section aria-labelledby="preview-heading" className={card}>
          <h2 id="preview-heading" className="text-sm font-semibold text-slate-500">
            ตัวอย่าง
          </h2>
          <p className="mt-2 text-xl font-semibold text-slate-900">ร้อยละและเปอร์เซ็นต์</p>
          <p className="mt-1 leading-relaxed text-slate-700">
            ถ้าราคาสินค้าเพิ่มจาก 200 บาทเป็น 250 บาท ราคาเพิ่มขึ้นร้อยละเท่าใด? ส่วนที่เพิ่มคือ 50 บาท คิดเป็น 50 ÷ 200 = 25%
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={btn.primary}>ปุ่มหลัก</span>
            <span className={btn.secondary}>ปุ่มรอง</span>
          </div>
        </section>
      </div>
    </div>
  );
}

function OptionGroup({ legend, children }: { legend: string; children: ReactNode }) {
  return (
    <fieldset className={card}>
      <legend className="sr-only">{legend}</legend>
      <p aria-hidden="true" className="mb-3 font-semibold text-slate-900">
        {legend}
      </p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{children}</div>
    </fieldset>
  );
}

function Option({
  name,
  checked,
  onSelect,
  testId,
  children,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  testId: string;
  children: ReactNode;
}) {
  return (
    <label
      data-testid={testId}
      className={cn(
        "flex cursor-pointer flex-col items-start gap-2 rounded-lg border-2 p-3 transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-600",
        checked ? "border-blue-600 bg-blue-50" : "border-slate-200 hover:border-slate-300",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      {children}
    </label>
  );
}

function ThemeSwatch({ theme }: { theme: Theme }) {
  const halves = theme === "system" ? [SWATCH.light, SWATCH.dark] : [SWATCH[theme]];
  return (
    <span aria-hidden="true" className="flex h-12 w-full overflow-hidden rounded-md border border-slate-300">
      {halves.map(([paper, text, accent], i) => (
        <span key={i} className="flex flex-1 flex-col justify-center gap-1 px-2" style={{ backgroundColor: paper }}>
          <span className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: text }} />
          <span className="h-1.5 w-1/2 rounded-full" style={{ backgroundColor: accent }} />
        </span>
      ))}
    </span>
  );
}
