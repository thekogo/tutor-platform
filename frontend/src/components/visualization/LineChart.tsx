"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { formatNumber, samplesOf, tickLabels, ticksFor } from "./calc-engine";
import { DataTable, Legend, SERIES } from "./ChartParts";
import { evaluate, type Scope } from "./expr";
import type { LineChart as Config } from "./schema";

const HEIGHT = 260;
const LABEL_ROW = 16;
const TABLE_ROWS = 10;

/** Up to three lines over one pair of axes, with a crosshair that reads out every line at once. */
export function LineChart({ chart, scope }: { chart: Config; scope: Scope }) {
  const [box, width] = useWidth();
  const clip = useId();
  const [hover, setHover] = useState<number | null>(null);

  const xs = samplesOf(chart, scope);
  if (xs.length < 2) return null;
  const [x0, x1] = [xs[0], xs[xs.length - 1]];
  const lines = chart.series.map((s) => ({ label: s.label, ys: xs.map((x) => evaluate(s.formula, { ...scope, x })) }));
  const references = (chart.references ?? []).map((r) => ({ label: r.label, y: evaluate(r.at, scope) })).filter((r) => Number.isFinite(r.y));
  const marks = (chart.marks ?? [])
    .map((m) => ({ label: m.label, x: evaluate(m.x, scope), y: m.y === undefined ? undefined : evaluate(m.y, scope) }))
    .filter((m) => m.x >= x0 && m.x <= x1 && (m.y === undefined || Number.isFinite(m.y)));
  const dots = marks.filter((m) => m.y !== undefined);
  const verticals = marks.filter((m) => m.y === undefined);

  const shownYs = [...lines.flatMap((l) => l.ys), ...references.map((r) => r.y), ...dots.map((d) => d.y!)].filter(Number.isFinite);
  const yTicks = ticksFor(chart.y.min ?? Math.min(0, ...shownYs), chart.y.max ?? Math.max(0, ...shownYs));
  const [y0, y1] = [yTicks[0], yTicks[yTicks.length - 1]];
  const yLabels = tickLabels(yTicks);
  const xTicks = ticksFor(x0, x1, width < 420 ? 4 : 7).filter((t) => t >= x0 && t <= x1 && (!chart.x.whole || Number.isInteger(t)));
  const xLabels = tickLabels(xTicks, true);

  // Each vertical mark has a row of its own above the plot, so labels never collide.
  const top = 10 + verticals.length * LABEL_ROW;
  const left = 12 + Math.max(...yLabels.map((l) => l.length)) * 7;
  const right = width - 12;
  const height = HEIGHT + verticals.length * LABEL_ROW;
  const bottom = height - 24;
  const px = (x: number) => left + ((x - x0) / (x1 - x0)) * (right - left);
  const py = (y: number) => bottom - ((y - y0) / (y1 - y0)) * (bottom - top);

  const showX = (n: number) => formatNumber(n, chart.x.digits) + (chart.x.unit ?? "");
  const showY = (n: number) => (Number.isFinite(n) ? formatNumber(n, chart.y.digits) + (chart.y.unit ?? "") : "–");

  function onPointer(e: PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const share = (e.clientX - r.left - left) / (right - left);
    setHover(Math.round(Math.min(Math.max(share, 0), 1) * (xs.length - 1)));
  }
  function onKey(e: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (by === undefined) return;
    e.preventDefault();
    const stride = Math.max(1, Math.round((xs.length - 1) / 24));
    setHover((h) => Math.min(Math.max((h ?? 0) + by * stride, 0), xs.length - 1));
  }

  const at = hover !== null && hover < xs.length ? hover : null;
  const every = Math.max(1, Math.ceil((xs.length - 1) / TABLE_ROWS));
  const halo = { paintOrder: "stroke", stroke: "var(--color-white)", strokeWidth: 4, strokeLinejoin: "round" } as const;

  return (
    <figure className="m-0 flex flex-col gap-2" data-testid="line-chart">
      <figcaption className="text-sm font-medium text-slate-800">
        {chart.y.label}
        {chart.y.unit && ` (${chart.y.unit.trim()})`}
      </figcaption>
      {lines.length > 1 && <Legend mark="line" items={lines.map((l) => l.label)} />}
      <div ref={box} className="relative">
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          className="block touch-pan-y text-[11px]"
          role="img"
          aria-label={`กราฟ ${chart.y.label} ตาม ${chart.x.label} ค่าทั้งหมดอยู่ในตารางใต้กราฟ`}
          tabIndex={0}
          onPointerMove={onPointer}
          onPointerDown={onPointer}
          onPointerLeave={() => setHover(null)}
          onKeyDown={onKey}
          onBlur={() => setHover(null)}
        >
          <clipPath id={clip}>
            <rect x={left} y={top - 2} width={right - left + 2} height={bottom - top + 4} />
          </clipPath>
          {yTicks.map((t, i) => (
            <g key={t}>
              <line x1={left} x2={right} y1={py(t)} y2={py(t)} stroke={t === 0 && y0 < 0 ? "var(--color-slate-400)" : "var(--color-slate-200)"} />
              <text x={left - 6} y={py(t) + 4} textAnchor="end" className="fill-slate-600 tabular-nums">
                {yLabels[i]}
              </text>
            </g>
          ))}
          {xTicks.map((t, i) => (
            <text key={t} x={px(t)} y={bottom + 16} textAnchor={px(t) > right - 14 ? "end" : px(t) < left + 14 ? "start" : "middle"} className="fill-slate-600 tabular-nums">
              {xLabels[i]}
            </text>
          ))}
          {references
            .filter((r) => r.y >= y0 && r.y <= y1)
            .map((r) => (
              <line key={r.label} x1={left} x2={right} y1={py(r.y)} y2={py(r.y)} stroke="var(--color-slate-600)" strokeWidth={1.5} strokeDasharray="6 4" />
            ))}
          {verticals.map((m, i) => (
            <line key={m.label} x1={px(m.x)} x2={px(m.x)} y1={4 + i * LABEL_ROW} y2={bottom} stroke="var(--color-slate-600)" strokeWidth={1.5} strokeDasharray="6 4" />
          ))}
          {at !== null && <line x1={px(xs[at])} x2={px(xs[at])} y1={top} y2={bottom} stroke="var(--color-slate-400)" />}
          <g clipPath={`url(#${clip})`}>
            {lines.map((l, i) => (
              <path key={l.label} d={pathOf(l.ys, xs, px, py)} fill="none" stroke={SERIES[i]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            ))}
          </g>
          {at !== null &&
            lines.map((l, i) => inside(l.ys[at], y0, y1) && <circle key={l.label} cx={px(xs[at])} cy={py(l.ys[at])} r={4} fill={SERIES[i]} stroke="var(--color-white)" strokeWidth={2} />)}
          {references
            .filter((r) => r.y >= y0 && r.y <= y1)
            .map((r) => (
              <text key={r.label} x={right} y={py(r.y) + (py(r.y) < top + 12 ? 15 : -5)} textAnchor="end" className="fill-slate-700" style={halo}>
                {r.label} {showY(r.y)}
              </text>
            ))}
          {verticals.map((m, i) => (
            <text key={m.label} {...beside(px(m.x), left, right)} y={4 + (i + 1) * LABEL_ROW - 5} className="fill-slate-700" style={halo}>
              {m.label} {showX(m.x)}
            </text>
          ))}
          {dots
            .filter((d) => inside(d.y!, y0, y1))
            .map((d) => (
              <g key={d.label}>
                <circle cx={px(d.x)} cy={py(d.y!)} r={5} fill="var(--color-slate-900)" stroke="var(--color-white)" strokeWidth={2} />
                <text {...beside(px(d.x), left, right)} y={py(d.y!) + (py(d.y!) < top + 20 ? 18 : -9)} className="fill-slate-900 font-semibold" style={halo}>
                  {d.label}
                </text>
              </g>
            ))}
        </svg>
        {at !== null && (
          <div
            className="pointer-events-none absolute top-1 z-10 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-md"
            style={px(xs[at]) > width / 2 ? { right: width - px(xs[at]) + 10 } : { left: px(xs[at]) + 10 }}
            data-testid="chart-tooltip"
          >
            <div>
              {chart.x.label} {showX(xs[at])}
            </div>
            {lines.map((l, i) => (
              <div key={l.label} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-0.5 w-3 rounded" style={{ background: SERIES[i] }} />
                <strong className="text-slate-900">{showY(l.ys[at])}</strong> {lines.length > 1 && l.label}
              </div>
            ))}
            {references.map((r) => (
              <div key={r.label}>
                <strong className="text-slate-900">{showY(r.y)}</strong> {r.label}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="-mt-1 text-center text-xs text-slate-600">
        {chart.x.label}
        {chart.x.unit && ` (${chart.x.unit.trim()})`}
      </div>
      <DataTable
        head={[chart.x.label, ...lines.map((l) => l.label), ...references.map((r) => r.label)]}
        rows={xs.flatMap((x, i) => (i % every === 0 ? [[showX(x), ...lines.map((l) => showY(l.ys[i])), ...references.map((r) => showY(r.y))]] : []))}
      />
    </figure>
  );
}

const inside = (y: number, lo: number, hi: number) => y >= lo && y <= hi;

/** Text next to a vertical line, on the side with more room. */
function beside(x: number, left: number, right: number): { x: number; textAnchor: "start" | "end" } {
  return x > (left + right) / 2 ? { x: x - 6, textAnchor: "end" } : { x: x + 6, textAnchor: "start" };
}

/** An SVG path that breaks where the formula has no number. */
function pathOf(ys: number[], xs: number[], px: (x: number) => number, py: (y: number) => number): string {
  let pen = "M";
  return ys
    .map((y, i) => {
      if (!Number.isFinite(y)) {
        pen = "M";
        return "";
      }
      // Far outside the plot the clip hides it; keep coordinates small enough for the renderer.
      const point = `${pen}${px(xs[i]).toFixed(1)} ${Math.min(Math.max(py(y), -1e4), 1e4).toFixed(1)}`;
      pen = "L";
      return point;
    })
    .join("");
}

/** The element's width, so that text keeps its size on every screen. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const seen = new ResizeObserver(([e]) => setWidth(Math.max(Math.round(e.contentRect.width), 200)));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [ref, width] as const;
}
