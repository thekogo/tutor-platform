"use client";

import { useId, type ReactNode } from "react";
import { isDrawn, locate, spotsOf, tickLabels, ticksFor, type Point } from "./calc-engine";
import { SERIES } from "./ChartParts";
import { evaluate, type Scope } from "./expr";
import type { FigureChart, Shape, Side } from "./schema";
import { useWidth } from "./useWidth";

const MAX_HEIGHT = 380;
const PAD = 22; // room for labels at the edge
const ANGLE_R = 20;
const halo = { paintOrder: "stroke", stroke: "var(--color-white)", strokeWidth: 4, strokeLinejoin: "round" } as const;
const INK = "var(--color-slate-700)";

/** A drawing to scale whose points follow the inputs. */
export function Figure({ chart, scope, text }: { chart: FigureChart; scope: Scope; text: (s: string) => string }) {
  const [box, width] = useWidth();
  const clip = useId();
  const [[x0, x1], [y0, y1]] = [chart.x, chart.y];
  const scale = Math.min((width - 2 * PAD) / (x1 - x0), (MAX_HEIGHT - 2 * PAD) / (y1 - y0));
  const height = (y1 - y0) * scale + 2 * PAD;
  const left = (width - (x1 - x0) * scale) / 2;
  const px = ([x, y]: Point): Point => [left + (x - x0) * scale, PAD + (y1 - y) * scale];

  const shapes = chart.shapes.filter((s) => isDrawn(s, scope));
  const placed = shapes.map((s) => spotsOf(s).map((p) => px(locate(chart, p, scope))));
  // Labels point away from the middle of what is drawn.
  const all = placed.flat().filter((p) => p.every(Number.isFinite));
  const middle: Point = [mean(all.map((p) => p[0])), mean(all.map((p) => p[1]))];
  const draw = { scope, scale, text, middle };

  return (
    <figure className="m-0 flex flex-col gap-2" data-testid="figure">
      <figcaption className="text-sm font-medium text-slate-800">{text(chart.label)}</figcaption>
      <div ref={box}>
        <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} className="block text-[13px]" role="img" aria-label={`ภาพ ${text(chart.label)}`}>
          <clipPath id={clip}>
            <rect x={left - 1} y={PAD - 1} width={(x1 - x0) * scale + 2} height={height - 2 * PAD + 2} />
          </clipPath>
          {chart.axes && <Axes x={chart.x} y={chart.y} px={px} />}
          {/* Every drawing first, then every label, so that no fill covers a label. */}
          {shapes.map((s, i) => (
            <g key={i} clipPath={s.kind === "line" ? `url(#${clip})` : undefined}>
              <Drawing shape={s} at={placed[i]} {...draw} />
            </g>
          ))}
          {shapes.map((s, i) => (
            <Label key={i} shape={s} at={placed[i]} {...draw} />
          ))}
        </svg>
      </div>
    </figure>
  );
}

type Props = { shape: Shape; at: Point[]; scope: Scope; scale: number; text: (s: string) => string; middle: Point };

function Drawing({ shape: s, at, scope, scale }: Props): ReactNode {
  const colour = s.tone ? SERIES[s.tone - 1] : INK;
  const line = { stroke: colour, strokeWidth: 2, strokeLinejoin: "round", strokeDasharray: "dashed" in s && s.dashed ? "6 4" : undefined } as const;
  const fill = (on: boolean) => ({ fill: on ? colour : "none", fillOpacity: 0.2 });
  const [[x, y]] = at;
  switch (s.kind) {
    case "polygon":
      return <polygon points={at.join(" ")} {...line} {...fill(s.fill ?? true)} />;
    case "line":
      return (
        <>
          <polyline points={at.join(" ")} {...line} fill="none" />
          {s.arrow && <Arrow from={at[at.length - 2]} to={at[at.length - 1]} colour={colour} />}
        </>
      );
    case "circle":
      return <circle cx={x} cy={y} r={Math.max(evaluate(s.r, scope), 0) * scale} {...line} {...fill(s.fill ?? false)} />;
    case "sector": {
      const r = Math.max(evaluate(s.r, scope), 0) * scale;
      const [from, to] = [evaluate(s.from, scope), evaluate(s.to, scope)];
      if (to - from >= 359.999) return <circle cx={x} cy={y} r={r} {...line} {...fill(true)} />;
      const [a, b] = [polar(at[0], r, from), polar(at[0], r, to)];
      return <path d={`M${x} ${y}L${a.join(" ")}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 0 ${b.join(" ")}Z`} {...line} {...fill(true)} />;
    }
    case "angle": {
      const [p, v, q] = at;
      const { a, b, size } = corner(p, v, q);
      const [c, d] = [polar(v, ANGLE_R, a), polar(v, ANGLE_R, b)];
      const mark = { ...line, strokeWidth: 1.5, fill: "none" };
      if (Math.abs(size - 90) < 0.05) {
        const k = 0.6;
        const [e, f] = [mix(v, c, k), mix(v, d, k)];
        return <path d={`M${e.join(" ")}L${e[0] + f[0] - v[0]} ${e[1] + f[1] - v[1]}L${f.join(" ")}`} {...mark} />;
      }
      return <path d={`M${c.join(" ")}A${ANGLE_R} ${ANGLE_R} 0 0 0 ${d.join(" ")}`} {...mark} />;
    }
    case "dot":
      return <circle cx={x} cy={y} r={5} fill={s.tone ? colour : "var(--color-slate-900)"} stroke="var(--color-white)" strokeWidth={2} />;
    case "text":
      return null;
  }
}

function Label({ shape: s, at, scope, scale, text, middle }: Props): ReactNode {
  const words = s.kind === "text" ? s.text : s.kind === "circle" ? undefined : s.label;
  if (words === undefined) return null;
  let where: Point = at[0];
  let away: Point = [0, 0];
  if (s.kind === "polygon") where = [mean(at.map((p) => p[0])), mean(at.map((p) => p[1]))];
  if (s.kind === "dot") away = s.side ? SIDE[s.side] : unit(middle, where);
  if (s.kind === "line") {
    const [a, b] = at;
    where = mix(a, b, 0.5);
    const across = unit([0, 0], [b[1] - a[1], a[0] - b[0]]);
    const out = (where[0] - middle[0]) * across[0] + (where[1] - middle[1]) * across[1] >= 0 ? 1 : -1;
    away = s.side ? SIDE[s.side] : [across[0] * out, across[1] * out];
  }
  if (s.kind === "sector") {
    const [from, to] = [evaluate(s.from, scope), evaluate(s.to, scope)];
    where = polar(at[0], evaluate(s.r, scope) * scale * 0.62, (from + to) / 2);
  }
  if (s.kind === "angle") {
    const { a, b } = corner(at[0], at[1], at[2]);
    where = polar(at[1], ANGLE_R + 15, (a + b) / 2);
  }
  // Text beside a point starts or ends there; above, below or on it, it is centred.
  const anchor = away[0] > 0.35 ? "start" : away[0] < -0.35 ? "end" : "middle";
  const strong = s.kind === "dot" || (s.kind === "text" && s.strong);
  return (
    <text x={where[0] + away[0] * 9} y={where[1] + away[1] * 13 + 4.5} textAnchor={anchor} className={strong ? "fill-slate-900 font-semibold" : "fill-slate-800"} style={halo}>
      {text(words)}
    </text>
  );
}

function Arrow({ from, to, colour }: { from: Point; to: Point; colour: string }) {
  const [dx, dy] = unit(from, to);
  const back: Point = [to[0] - dx * 9, to[1] - dy * 9];
  return <polygon points={[to, [back[0] - dy * 5, back[1] + dx * 5], [back[0] + dy * 5, back[1] - dx * 5]].join(" ")} fill={colour} />;
}

function Axes({ x, y, px }: { x: [number, number]; y: [number, number]; px: (p: Point) => Point }) {
  const on = (range: [number, number]) => ticksFor(...range, 8).filter((t) => t >= range[0] && t <= range[1]);
  const [xs, ys] = [on(x), on(y)];
  const at = (v: number, [lo, hi]: [number, number]) => Math.min(Math.max(v, lo), hi);
  const [ax, ay] = [at(0, x), at(0, y)];
  const stroke = (t: number, axis: number) => (t === axis ? "var(--color-slate-500)" : "var(--color-slate-200)");
  const line = (a: Point, b: Point) => ({ x1: px(a)[0], y1: px(a)[1], x2: px(b)[0], y2: px(b)[1] });
  const [xl, yl] = [tickLabels(xs, true), tickLabels(ys, true)];
  return (
    <g className="text-[11px]">
      {xs.filter((t) => t !== ax).map((t) => <line key={`x${t}`} {...line([t, y[0]], [t, y[1]])} stroke={stroke(t, ax)} />)}
      {ys.filter((t) => t !== ay).map((t) => <line key={`y${t}`} {...line([x[0], t], [x[1], t])} stroke={stroke(t, ay)} />)}
      <line {...line([ax, y[0]], [ax, y[1]])} stroke={stroke(ax, ax)} />
      <line {...line([x[0], ay], [x[1], ay])} stroke={stroke(ay, ay)} />
      {xs.map((t, i) => t !== ax && <text key={t} x={px([t, ay])[0]} y={px([t, ay])[1] + 14} textAnchor="middle" className="fill-slate-600 tabular-nums">{xl[i]}</text>)}
      {ys.map((t, i) => t !== ay && <text key={t} x={px([ax, t])[0] - 6} y={px([ax, t])[1] + 4} textAnchor="end" className="fill-slate-600 tabular-nums">{yl[i]}</text>)}
    </g>
  );
}

const H = Math.SQRT1_2;
const SIDE: Record<Side, Point> = { n: [0, -1], ne: [H, -H], e: [1, 0], se: [H, H], s: [0, 1], sw: [-H, H], w: [-1, 0], nw: [-H, -H] };

const mean = (ns: number[]) => (ns.length === 0 ? 0 : ns.reduce((a, b) => a + b, 0) / ns.length);
const mix = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

function unit(a: Point, b: Point): Point {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const size = Math.hypot(dx, dy);
  return size < 1e-6 ? [0, -1] : [dx / size, dy / size];
}

/** A point on the screen at an angle counter-clockwise from the right. */
function polar([x, y]: Point, r: number, degrees: number): Point {
  const t = (degrees * Math.PI) / 180;
  return [x + r * Math.cos(t), y - r * Math.sin(t)];
}

/** The angle p-v-q as a counter-clockwise turn from `a` to `b`, never more than 180°. */
function corner(p: Point, v: Point, q: Point): { a: number; b: number; size: number } {
  const of = (o: Point) => (Math.atan2(v[1] - o[1], o[0] - v[0]) * 180) / Math.PI;
  const [a, b] = [of(p), of(q)];
  const turn = (((b - a) % 360) + 360) % 360;
  return turn <= 180 ? { a, b: a + turn, size: turn } : { a: b, b: b + 360 - turn, size: 360 - turn };
}
