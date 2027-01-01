"use client";

import { useState, type CSSProperties } from "react";
import { btn, cn } from "@/lib/ui";
import { SERIES } from "./ChartParts";
import { Choices } from "./Choices";
import { InlineCode } from "./InlineCode";
import type { PassageConfig } from "./schema";
import { TONE } from "./tone";

const COLOURS = [...SERIES, "var(--color-slate-500)"];

/** A text whose parts reveal their role when picked, and claims about it to judge. Nothing is scored. */
export function AnnotatedPassage({ config }: { config: PassageConfig }) {
  const [tab, setTab] = useState(0);
  const passage = config.passages[tab];
  return (
    <div className="flex flex-col gap-4">
      {config.passages.length > 1 && <Choices labels={config.passages.map((p) => p.label)} picked={tab} onPick={setTab} plain />}
      <Passage key={tab} config={config} passage={passage} />
    </div>
  );
}

function Passage({ config, passage }: { config: PassageConfig; passage: PassageConfig["passages"][number] }) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const [judged, setJudged] = useState<ReadonlySet<number>>(new Set());
  /** The part whose note is shown, or the statement whose parts are marked. */
  const [focus, setFocus] = useState<{ part: number } | { statement: number } | null>(null);

  const { parts, statements = [] } = passage;
  const withRole = parts.flatMap((p, i) => (p.role ? [i] : []));
  const allOpen = withRole.length > 0 && withRole.every((i) => open.has(i));
  const marked = focus && "statement" in focus ? (statements[focus.statement].from ?? []) : [];
  const note = focus && "part" in focus ? parts[focus.part] : undefined;
  const roleOf = (id: string) => config.roles.findIndex((r) => r.id === id);

  function pick(i: number) {
    setOpen(new Set(open).add(i));
    setFocus({ part: i });
  }

  return (
    <>
      {withRole.length > 0 && <p className="text-sm text-slate-600">ลองเดาหน้าที่ของแต่ละส่วนก่อน แล้วแตะเพื่อดูเฉลย</p>}
      <p className="rounded-lg border border-slate-200 bg-slate-50 p-4 leading-loose text-slate-900" data-testid="passage">
        {parts.map((p, i) => {
          const isMarked = p.id !== undefined && marked.includes(p.id);
          const ring = isMarked && "rounded outline-2 outline-offset-1 outline-slate-700";
          if (p.role === undefined) {
            return (
              <span key={i} className={cn(ring)}>
                {p.text}
              </span>
            );
          }
          const k = roleOf(p.role);
          const shown = open.has(i);
          // A span, not a <button>: a button would not wrap with the lines of the text.
          return (
            <span
              key={i}
              role="button"
              tabIndex={0}
              aria-pressed={shown}
              className={cn("cursor-pointer rounded border-b-2 box-decoration-clone px-0.5", !shown && "border-dashed border-slate-400 hover:bg-slate-200", ring)}
              style={shown ? tint(k) : undefined}
              onClick={() => pick(i)}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                pick(i);
              }}
            >
              {p.text.trim()}
              {shown && <span className="ml-1 whitespace-nowrap text-xs font-semibold text-slate-700">[{config.roles[k].label}]</span>}
              {/\s$/.test(p.text) && " "}
            </span>
          );
        })}
      </p>
      {withRole.length > 0 && (
        <>
          <div aria-live="polite" className="min-h-6 text-sm text-slate-800" data-testid="passage-note">
            {note && (
              <>
                <strong>{config.roles[roleOf(note.role!)].label}</strong>
                {note.note && (
                  <>
                    {": "}
                    <InlineCode>{note.note}</InlineCode>
                  </>
                )}
              </>
            )}
          </div>
          <div>
            <button
              type="button"
              className={btn.secondary}
              onClick={() => {
                setOpen(new Set(allOpen ? [] : withRole));
                setFocus(null);
              }}
              data-testid="passage-all"
            >
              {allOpen ? "ซ่อนเฉลย" : "ดูเฉลยทั้งหมด"}
            </button>
          </div>
        </>
      )}
      {statements.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="text-sm font-semibold text-slate-900">{passage.question ?? "แตะแต่ละข้อเพื่อดูคำตอบ"}</div>
          {statements.map((s, i) => {
            const shown = judged.has(i);
            const tone = TONE[s.verdict === "yes" ? "ok" : "error"];
            return (
              <button
                key={i}
                type="button"
                aria-expanded={shown}
                className={cn("rounded-lg border px-3 py-2 text-left text-sm", shown ? tone.className : "border-slate-300 bg-white text-slate-800 hover:bg-slate-100")}
                onClick={() => {
                  setJudged(new Set(judged).add(i));
                  setFocus({ statement: i });
                }}
                data-testid="passage-statement"
              >
                <span className="font-medium">{s.text}</span>
                {shown && (
                  <span className="mt-1 block">
                    <strong>
                      <span aria-hidden="true">{tone.icon} </span>
                      {config.verdicts?.[s.verdict]}
                    </strong>{" "}
                    <InlineCode>{s.because}</InlineCode>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function tint(k: number): CSSProperties {
  return { borderColor: COLOURS[k], background: `color-mix(in srgb, ${COLOURS[k]} 18%, transparent)` };
}
