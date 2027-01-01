"use client";

import { useId } from "react";
import { InlineCode } from "./InlineCode";

type Choice = { label: string; value: string };
export type FieldProps = {
  label: string;
  control:
    | { kind: "toggle"; checked: boolean; onChange: (v: boolean) => void }
    | { kind: "select"; choices: Choice[]; value: string; mono?: boolean; onChange: (v: string) => void }
    | { kind: "range"; min: number; max: number; step: number; value: number; /** The value as text. */ shown: string; onChange: (v: number) => void };
};

/** One labelled input of a figure. */
export function Field({ label, control: c }: FieldProps) {
  const id = useId();
  if (c.kind === "toggle") {
    return (
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-blue-700" checked={c.checked} onChange={(e) => c.onChange(e.target.checked)} />
        <span>
          <InlineCode>{label}</InlineCode>
        </span>
      </label>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm text-slate-800">
      <label htmlFor={id} className="font-medium">
        <InlineCode>{label}</InlineCode>
        {c.kind === "range" && `: ${c.shown}`}
      </label>
      {c.kind === "select" ? (
        <select
          id={id}
          className={`w-full rounded-lg border border-slate-300 bg-white px-2 py-2 ${c.mono ? "font-mono" : ""}`}
          value={c.value}
          onChange={(e) => c.onChange(e.target.value)}
        >
          {c.choices.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type="range"
          className="w-full accent-blue-700"
          min={c.min}
          max={c.max}
          step={c.step}
          value={c.value}
          aria-valuetext={c.shown}
          onChange={(e) => c.onChange(Number(e.target.value))}
        />
      )}
    </div>
  );
}

/** Divider and heading above the first of consecutive inputs with the same group. */
export function GroupHeading({ children }: { children: string }) {
  return <div className="border-t border-slate-300 pt-2 text-sm font-semibold text-slate-900">{children}</div>;
}
