/** Runs a Flow Simulator's rules. Pure: the browser and the content checks share it. */
import type { Condition, FlowConfig, FlowInput, FlowResult, Scalar, Step, Weight, When } from "./schema";

export type Values = Record<string, Scalar>;

export type Run = {
  /** Nodes visited, in order, from the start node. */
  path: string[];
  steps: { text: string; problem: boolean }[];
  result: FlowResult;
  /** How the run is counted when sending many: the split outcome's label, else the status. */
  label: string;
};

/** One possible run and its share (0–1]. Shares of one call add up to 1. */
export type Outcome = { share: number; run: Run };

export function defaultOf(input: FlowInput): Scalar {
  switch (input.kind) {
    case "select":
      return input.default ?? input.options[0];
    case "toggle":
      return input.default ?? false;
    case "range":
      return input.default;
  }
}

export function defaults(config: FlowConfig): Values {
  return Object.fromEntries(config.inputs.map((i) => [i.id, defaultOf(i)]));
}

function passes(c: Condition, v: Scalar): boolean {
  if (Array.isArray(c)) return c.includes(v);
  if (typeof c !== "object") return c === v;
  if ("not" in c) return Array.isArray(c.not) ? !c.not.includes(v) : c.not !== v;
  return typeof v === "number" && v >= (c.min ?? -Infinity) && v <= (c.max ?? Infinity);
}

export function matches(when: When | undefined, values: Values): boolean {
  return Object.entries(when ?? {}).every(([id, c]) => passes(c, values[id]));
}

function weightOf(w: Weight, values: Values): number {
  if (typeof w === "number") return w;
  const v = Number(values[w.input]);
  return Math.max(w.outOf === undefined ? v : w.outOf - v, 0);
}

/** Replaces {{input}} with that input's value. */
function fill(text: string, values: Values): string {
  return text.replace(/\{\{([a-z0-9-]+)\}\}/g, (all, id: string) => (id in values ? String(values[id]) : all));
}

/**
 * Every possible outcome for these inputs, or null when no rule gives a result.
 * `used` collects the indexes of the rules that matched (for the checks).
 */
export function outcomes(config: FlowConfig, values: Values, used?: Set<number>): Outcome[] | null {
  const path = [config.rows[0][0].id];
  const steps: Run["steps"] = [];
  const toSteps = (s: Step[] = []) =>
    s.map((x) => (typeof x === "string" ? { text: fill(x, values), problem: false } : { text: fill(x.text, values), problem: true }));
  const toResult = (r: FlowResult) => ({ ...r, summary: fill(r.summary, values) });

  for (const [i, rule] of config.rules.entries()) {
    if (!matches(rule.when, values)) continue;
    used?.add(i);
    path.push(...(rule.go ?? []));
    steps.push(...toSteps(rule.steps));
    if (rule.split) {
      const weighted = rule.split.map((o) => ({ o, w: weightOf(o.weight, values) })).filter(({ w }) => w > 0);
      const total = weighted.reduce((sum, { w }) => sum + w, 0);
      if (total === 0) return null;
      return weighted.map(({ o, w }) => ({
        share: w / total,
        run: { path: [...path, ...(o.go ?? [])], steps: [...steps, ...toSteps(o.steps)], result: toResult(o.result), label: o.label },
      }));
    }
    if (rule.result) return [{ share: 1, run: { path, steps, result: toResult(rule.result), label: rule.result.status } }];
  }
  return null;
}

/** The outcome to show before anything is sent: the most likely, the first on a tie. */
export function likeliest(all: Outcome[]): Run {
  return all.reduce((best, o) => (o.share > best.share ? o : best)).run;
}

/** Draws one outcome by weight. */
export function draw(all: Outcome[], random: () => number = Math.random): Run {
  let r = random();
  for (const o of all) {
    r -= o.share;
    if (r < 0) return o.run;
  }
  return all[all.length - 1].run;
}
