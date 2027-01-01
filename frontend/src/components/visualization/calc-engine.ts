/** What a Calculator shows for given inputs. Pure; shared by the component and the content checks. */
import { evaluate, type Scope } from "./expr";
import type { CalcConfig, CalcInput, CalcMessage, FigureChart, LineChart, Shape, Spot } from "./schema";

const SAMPLES = 120;

export function calcDefaults(config: CalcConfig): Scope {
  return Object.fromEntries(config.inputs.map((i) => [i.id, initial(i)]));
}

function initial(i: CalcInput): number {
  if (i.kind === "range") return i.default;
  if (i.kind === "toggle") return i.default ? 1 : 0;
  return i.default ?? i.options[0].value;
}

/** The inputs plus every value, each computed from the ones before it. */
export function compute(config: CalcConfig, inputs: Scope): Scope {
  const scope = { ...inputs };
  for (const v of config.values) scope[v.id] = evaluate(v.formula, scope);
  return scope;
}

/** The first message whose condition holds. */
export function pickMessage(config: CalcConfig, scope: Scope): CalcMessage | undefined {
  return config.messages.find((m) => m.when === undefined || evaluate(m.when, scope) === 1);
}

/** 1234.5 → "1,234.50" with two digits. Text shared by tiles, axes, tooltips and messages. */
export function formatNumber(n: number, digits = 0): string {
  const s = n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return /^-[0.,]*$/.test(s) ? s.slice(1) : s.replace("-", "−");
}

/** A value or input as the Learner reads it, e.g. "1,200 บาท". */
export function display(config: CalcConfig, id: string, scope: Scope): string {
  const n = scope[id];
  const v = config.values.find((x) => x.id === id);
  if (v) return Number.isFinite(n) ? formatNumber(n, v.digits) + (v.unit ?? "") : (v.none ?? "–");
  const i = config.inputs.find((x) => x.id === id);
  if (i?.kind === "range") return formatNumber(n, decimals(i.step)) + (i.unit ?? "");
  if (i?.kind === "select") return i.options.find((o) => o.value === n)?.label ?? "";
  return formatNumber(n);
}

export function interpolate(config: CalcConfig, text: string, scope: Scope): string {
  return text.replace(/\{\{([^}]*)\}\}/g, (_, id: string) => display(config, id, scope));
}

/** Digits after the point that a step needs: 0.25 → 2. */
function decimals(step: number): number {
  return (String(step).split(".")[1] ?? "").length;
}

/** The chart's x positions: even steps, or whole numbers only when `x.whole`. */
export function samplesOf(chart: LineChart, scope: Scope): number[] {
  const [a, b] = [evaluate(chart.x.min, scope), evaluate(chart.x.max, scope)];
  if (!(b > a)) return [];
  const n = chart.x.whole ? Math.min(Math.round(b - a), 1000) : SAMPLES;
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
}

export type Point = readonly [number, number];

/** Where a point of the figure is now. */
export function locate(chart: FigureChart, spot: Spot, scope: Scope): Point {
  const at = typeof spot === "string" ? chart.points[spot] : spot;
  return at ? [evaluate(at[0], scope), evaluate(at[1], scope)] : [NaN, NaN];
}

/** The points a shape is drawn from. */
export function spotsOf(shape: Shape): Spot[] {
  return shape.kind === "polygon" || shape.kind === "line" || shape.kind === "angle" ? shape.at : [shape.at];
}

export function isDrawn(shape: Shape, scope: Scope): boolean {
  return shape.when === undefined || evaluate(shape.when, scope) === 1;
}

/** Round axis ticks covering [lo, hi]. */
export function ticksFor(lo: number, hi: number, count = 5): number[] {
  const rough = (hi - lo || Math.abs(hi) || 1) / count;
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = unit * ([1, 2, 2.5, 5, 10].find((m) => m * unit >= rough * 0.999) ?? 10);
  const first = Math.floor(lo / step + 1e-9);
  const last = Math.ceil(hi / step - 1e-9);
  return Array.from({ length: Math.max(last - first, 1) + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

/** Tick labels in one style: 20,000 → "20K", 1,500,000 → "1.5M". `full` spells out everything under a million. */
export function tickLabels(ticks: number[], full = false): string[] {
  const top = Math.max(...ticks.map(Math.abs));
  const [by, suffix] = top >= 1e6 ? [1e6, "M"] : top >= 1e4 && !full ? [1e3, "K"] : [1, ""];
  const digits = Math.max(...ticks.map((t) => decimals(Number((t / by).toPrecision(6)))));
  return ticks.map((t) => (t === 0 ? "0" : formatNumber(t / by, digits) + suffix));
}
