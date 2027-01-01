"use client";

import { formatNumber } from "./calc-engine";
import { DataTable, Legend, SERIES } from "./ChartParts";
import { evaluate, type Scope } from "./expr";
import type { BarChart as Config } from "./schema";

/** Horizontal bars, so that long labels fit. With `from` they are spans: a timeline, a range. */
export function BarChart({ chart, scope }: { chart: Config; scope: Scope }) {
  const show = (n: number) => (Number.isFinite(n) ? formatNumber(n, chart.digits) + (chart.unit ?? "") : "–");
  const bars = chart.bars.map((b) => {
    const from = evaluate(b.from ?? "0", scope);
    const to = evaluate(b.to, scope);
    return { label: b.label, from, to, highlight: b.highlight !== undefined && evaluate(b.highlight, scope) === 1 };
  });
  const references = (chart.references ?? [])
    .map((r) => ({ label: r.label, at: evaluate(r.at, scope) }))
    .filter((r) => Number.isFinite(r.at));
  const spans = chart.bars.some((b) => b.from !== undefined);
  const all = [...bars.flatMap((b) => [b.from, b.to]), ...references.map((r) => r.at)].filter(Number.isFinite);
  const lo = chart.min ?? Math.min(...(spans ? [] : [0]), ...all);
  const hi = Math.max(chart.max ?? Math.max(0, ...all), lo + 1e-9);
  const at = (n: number) => `${(Math.min(Math.max((n - lo) / (hi - lo), 0), 1) * 100).toFixed(3)}%`;
  const row = "grid grid-cols-[minmax(5rem,32%)_minmax(0,1fr)] items-center gap-x-3";

  return (
    <figure className="m-0 flex flex-col gap-2" data-testid="bar-chart">
      <figcaption className="text-sm font-medium text-slate-800">{chart.label}</figcaption>
      {chart.highlight && <Legend mark="bar" first={1} items={[chart.highlight]} />}
      <div className="text-sm text-slate-700">
        {references.map((r, i) => (
          <div key={r.label} className={row}>
            <span />
            <div className="relative mr-24 h-5">
              <RefLine left={at(r.at)} />
              <span
                className="absolute bottom-0.5 whitespace-nowrap bg-white px-1 text-xs text-slate-600"
                style={(r.at - lo) / (hi - lo) > 0.5 ? { right: `calc(100% - ${at(r.at)} + 3px)` } : { left: `calc(${at(r.at)} + 3px)` }}
              >
                {r.label} {show(r.at)}
              </span>
              {references.slice(0, i).map((p) => (
                <RefLine key={p.label} left={at(p.at)} />
              ))}
            </div>
          </div>
        ))}
        {bars.map((b) => {
          const [left, right] = [Math.min(b.from, b.to), Math.max(b.from, b.to)];
          const forward = b.to >= b.from;
          return (
            <div key={b.label} className={row} data-bar={b.label}>
              <span className="py-1 leading-tight">{b.label}</span>
              <div className="relative mr-24 h-9 self-stretch">
                {lo < 0 && hi > 0 && <span aria-hidden="true" className="absolute inset-y-0 w-px bg-slate-300" style={{ left: at(0) }} />}
                {Number.isFinite(b.to - b.from) && (
                  <span
                    aria-hidden="true"
                    className={`absolute top-1/2 h-5 -translate-y-1/2 transition-[left,width] motion-reduce:transition-none ${spans ? "rounded" : forward ? "rounded-r" : "rounded-l"}`}
                    style={{ left: at(left), width: `calc(${at(right)} - ${at(left)})`, background: SERIES[b.highlight ? 1 : 0] }}
                    title={`${b.label}: ${spans ? `${show(b.from)} – ${show(b.to)}` : show(b.to)}`}
                  />
                )}
                {references.map((r) => (
                  <RefLine key={r.label} left={at(r.at)} />
                ))}
                <span className="absolute top-1/2 -translate-y-1/2 whitespace-nowrap bg-white/80 pl-1.5 font-medium text-slate-900" style={{ left: at(right) }}>
                  {show(b.to - b.from)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
      {spans && (
        <DataTable head={["", "เริ่ม", "ถึง", "ช่วง"]} rows={bars.map((b) => [b.label, show(b.from), show(b.to), show(b.to - b.from)])} />
      )}
    </figure>
  );
}

function RefLine({ left }: { left: string }) {
  return <span aria-hidden="true" className="absolute inset-y-0 border-l-[1.5px] border-dashed border-slate-500" style={{ left }} />;
}
