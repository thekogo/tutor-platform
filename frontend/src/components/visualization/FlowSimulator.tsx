"use client";

import { Fragment, useId, useRef, useState } from "react";
import { btn, cn } from "@/lib/ui";
import { FlowDiagram } from "./FlowDiagram";
import { defaults, draw, likeliest, outcomes, type Run, type Values } from "./flow-engine";
import { InlineCode } from "./InlineCode";
import type { FlowConfig, FlowInput, FlowResult, Scalar } from "./schema";

const MANY = 100;

const TONE: Record<FlowResult["tone"], { icon: string; className: string }> = {
  ok: { icon: "✓", className: "border-green-300 bg-green-50 text-green-900" },
  info: { icon: "→", className: "border-blue-300 bg-blue-50 text-blue-900" },
  error: { icon: "✗", className: "border-red-300 bg-red-50 text-red-900" },
};

/** Inputs, a diagram the run travels through, its result and the steps that led there. */
export function FlowSimulator({ config }: { config: FlowConfig }) {
  const [values, setValues] = useState<Values>(() => defaults(config));
  const [shown, setShown] = useState<Run | null>(() => firstRun(config, defaults(config)));
  const [tally, setTally] = useState<[string, number][] | null>(null);
  /** Bumped on each send, to replay the animation. */
  const [sent, setSent] = useState(0);
  const last = useRef<Values>(values);

  function change(next: Values) {
    last.current = next;
    setValues(next);
    setShown(firstRun(config, next));
    setTally(null);
  }

  function send(times: number) {
    const all = outcomes(config, last.current);
    if (!all) return;
    const runs = Array.from({ length: times }, () => draw(all));
    const counts = new Map(all.map((o) => [o.run.label, 0]));
    for (const r of runs) counts.set(r.label, (counts.get(r.label) ?? 0) + 1);
    setShown(runs[runs.length - 1]);
    setTally(times > 1 ? [...counts] : null);
    setSent((n) => n + 1);
  }

  const hasSplit = config.rules.some((r) => r.split);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 @3xl:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="flex flex-col gap-3">
          {config.inputs.map((input, i) => (
            <Fragment key={input.id}>
              {input.group && input.group !== config.inputs[i - 1]?.group && (
                <div className="border-t border-slate-300 pt-2 text-sm font-semibold text-slate-900">{input.group}</div>
              )}
              <Field input={input} value={values[input.id]} onChange={(v) => change({ ...values, [input.id]: v })} />
            </Fragment>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btn.primary} onClick={() => send(1)} data-testid="flow-send">
              ▶ ส่ง
            </button>
            {hasSplit && (
              <button type="button" className={btn.secondary} onClick={() => send(MANY)} data-testid="flow-send-many">
                ส่ง {MANY} ครั้ง
              </button>
            )}
            <button type="button" className={btn.ghost} onClick={() => change(defaults(config))} data-testid="flow-reset">
              รีเซ็ต
            </button>
          </div>
        </div>
        <FlowDiagram config={config} values={values} run={shown} play={sent} />
      </div>

      {shown && (
        <div className="grid gap-4 border-t border-slate-200 pt-4 @3xl:grid-cols-[17rem_minmax(0,1fr)]">
          <div aria-live="polite" className="flex flex-col gap-3">
            {tally ? (
              <Tally tally={tally} />
            ) : (
              <div className={cn("rounded-lg border px-3 py-2", TONE[shown.result.tone].className)} data-testid="flow-result">
                <div className="text-2xl font-bold">
                  <span aria-hidden="true">{TONE[shown.result.tone].icon} </span>
                  {shown.result.status}
                </div>
                <p className="text-sm">
                  <InlineCode>{shown.result.summary}</InlineCode>
                </p>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-1">
            {tally && <p className="text-sm text-slate-600">ขั้นตอนของครั้งสุดท้าย</p>}
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-sm text-slate-800" data-testid="flow-steps">
              {shown.steps.map((s, i) => (
                <li key={i} className={s.problem ? "font-semibold text-red-800" : undefined}>
                  {s.problem && <span aria-hidden="true">✗ </span>}
                  <InlineCode>{s.text}</InlineCode>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
}

function firstRun(config: FlowConfig, values: Values): Run | null {
  const all = outcomes(config, values);
  return all && likeliest(all);
}

function Tally({ tally }: { tally: [string, number][] }) {
  return (
    <dl className="flex flex-col gap-2 text-sm" data-testid="flow-tally">
      {tally.map(([label, n]) => (
        <div key={label} className="flex flex-col gap-1">
          <div className="flex justify-between gap-2">
            <dt className="font-mono">{label}</dt>
            <dd className="font-semibold">{n}</dd>
          </div>
          <div className="h-2 rounded bg-slate-200" aria-hidden="true">
            <div className="h-2 rounded bg-blue-700" style={{ width: `${(n / MANY) * 100}%` }} />
          </div>
        </div>
      ))}
    </dl>
  );
}

function Field({ input, value, onChange }: { input: FlowInput; value: Scalar; onChange: (v: Scalar) => void }) {
  const id = useId();
  if (input.kind === "toggle") {
    return (
      <label className="flex items-start gap-2 text-sm text-slate-800">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-blue-700" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
        <span>
          <InlineCode>{input.label}</InlineCode>
        </span>
      </label>
    );
  }
  return (
    <div className="flex flex-col gap-1 text-sm text-slate-800">
      <label htmlFor={id} className="font-medium">
        <InlineCode>{input.label}</InlineCode>
        {input.kind === "range" && `: ${value}${input.unit ?? ""}`}
      </label>
      {input.kind === "select" ? (
        <select id={id} className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 font-mono" value={String(value)} onChange={(e) => onChange(e.target.value)}>
          {input.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type="range"
          className="w-full accent-blue-700"
          min={input.min}
          max={input.max}
          step={input.step}
          value={Number(value)}
          onChange={(e) => onChange(Number(e.target.value))}
        />
      )}
    </div>
  );
}
