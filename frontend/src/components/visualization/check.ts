/**
 * Checks an authored Visualization beyond its shape: references resolve, every
 * combination of inputs ends in a result, no rule is dead, and the author's
 * expected cases hold. Used by the content tests, not shipped to the browser.
 */
import { defaults, outcomes, type Values } from "./flow-engine";
import { calcDefaults, compute, isDrawn, locate, pickMessage, samplesOf, spotsOf } from "./calc-engine";
import { evaluate, parseFormula, type Scope } from "./expr";
import {
  calcCaseSchema,
  flowCaseSchema,
  visualizationSchema,
  type CalcCase,
  type CalcConfig,
  type CalcInput,
  type FigureChart,
  type FlowCase,
  type FlowConfig,
  type FlowInput,
  type PassageConfig,
  type Scalar,
  type When,
} from "./schema";

const MAX_COMBINATIONS = 100_000;

/** Problems found in an authored file (parsed YAML: the block plus `cases`); empty = valid. */
export function checkAuthored(raw: unknown): string[] {
  if (typeof raw !== "object" || raw === null) return ["not an object"];
  const { cases, ...block } = raw as Record<string, unknown>;
  const parsed = visualizationSchema.safeParse(block);
  if (!parsed.success) return parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
  const v = parsed.data;
  if (v.type === "flow-simulator") {
    const list = flowCaseSchema.array().min(1, "write at least one expected case").safeParse(cases ?? []);
    if (!list.success) return list.error.issues.map((i) => `${["cases", ...i.path].join(".")}: ${i.message}`);
    const errs = checkFlow(v.config);
    return errs.length > 0 ? errs : list.data.flatMap((c, i) => checkCase(v.config, c, i));
  }
  if (v.type === "calculator") {
    const list = calcCaseSchema.array().min(1, "write at least one expected case").safeParse(cases ?? []);
    if (!list.success) return list.error.issues.map((i) => `${["cases", ...i.path].join(".")}: ${i.message}`);
    const errs = checkCalc(v.config);
    return errs.length > 0 ? errs : list.data.flatMap((c, i) => checkCalcCase(v.config, c, i));
  }
  if (cases !== undefined) return ["cases: only a flow-simulator or a calculator has expected cases"];
  if (v.type === "annotated-passage") return checkPassages(v.config);
  const names =
    v.type === "annotated-code"
      ? [v.config.tabs.map((t) => t.label)]
      : [v.config.options.map((o) => o.id), v.config.options.map((o) => o.label), ...v.config.options.map((o) => (o.points ?? []).map((p) => p.label))];
  return [...new Set(names.flatMap(duplicates))].map((n) => `"${n}" is used twice`);
}

function duplicates(xs: string[]): string[] {
  return xs.filter((x, i) => xs.indexOf(x) !== i);
}

function valuesOf(input: FlowInput): Scalar[] {
  if (input.kind === "select") return input.options;
  if (input.kind === "toggle") return [false, true];
  const n = Math.floor((input.max - input.min) / input.step + 1e-9);
  return Array.from({ length: n + 1 }, (_, i) => input.min + i * input.step);
}

function checkFlow(config: FlowConfig): string[] {
  const errs: string[] = [];
  const nodes = config.rows.flat().map((n) => n.id);
  const inputs = new Map(config.inputs.map((i) => [i.id, i]));
  for (const d of duplicates(nodes)) errs.push(`node "${d}" is used twice`);
  for (const d of duplicates(config.inputs.map((i) => i.id))) errs.push(`input "${d}" is used twice`);

  const needNode = (id: string, where: string) => {
    if (!nodes.includes(id)) errs.push(`${where}: unknown node "${id}"`);
  };
  const needValue = (id: string, v: Scalar, where: string) => {
    const input = inputs.get(id);
    if (!input) errs.push(`${where}: unknown input "${id}"`);
    else if (!valuesOf(input).includes(v)) errs.push(`${where}: ${id} can never be ${JSON.stringify(v)}`);
  };
  const needWhen = (when: When | undefined, where: string) => {
    for (const [id, c] of Object.entries(when ?? {})) {
      if (typeof c === "object" && !Array.isArray(c) && !("not" in c)) {
        if (inputs.get(id)?.kind !== "range") errs.push(`${where}: min/max needs a range input, "${id}" is not one`);
        continue;
      }
      const wanted = typeof c === "object" && !Array.isArray(c) && "not" in c ? c.not : c;
      for (const v of [wanted].flat() as Scalar[]) needValue(id, v, where);
    }
  };

  for (const i of config.inputs) if (!valuesOf(i).includes(defaults(config)[i.id])) errs.push(`input "${i.id}": default is not one of its values`);
  const edges = new Set<string>();
  config.edges.forEach((e, i) => {
    const [from, to] = Array.isArray(e) ? e : [e.from, e.to];
    needNode(from, `edges.${i}`);
    needNode(to, `edges.${i}`);
    if (!Array.isArray(e)) needWhen(e.brokenWhen, `edges.${i}`);
    edges.add(`${from}>${to}`);
  });
  config.rules.forEach((r, i) => {
    const where = `rules.${i}`;
    needWhen(r.when, where);
    if (r.result && r.split) errs.push(`${where}: has both a result and a split`);
    for (const part of [r, ...(r.split ?? [])]) {
      for (const n of part.go ?? []) needNode(n, where);
      if (part.result?.at) needNode(part.result.at, where);
      for (const s of [...(part.steps ?? []).map((x) => (typeof x === "string" ? x : x.text)), part.result?.summary ?? ""]) {
        for (const [, id] of s.matchAll(/\{\{([^}]*)\}\}/g)) if (!inputs.has(id)) errs.push(`${where}: unknown input "${id}" in text`);
      }
    }
    for (const o of r.split ?? []) {
      if (typeof o.weight === "object" && inputs.get(o.weight.input)?.kind !== "range") errs.push(`${where}: weight needs a range input`);
    }
  });
  const size = config.inputs.reduce((n, i) => n * valuesOf(i).length, 1);
  if (size > MAX_COMBINATIONS) errs.push(`${size} combinations of inputs; at most ${MAX_COMBINATIONS} can be checked`);
  if (errs.length > 0) return errs;

  // Try every combination of inputs.
  const used = new Set<number>();
  const found = new Set<string>();
  const visit = (i: number, values: Values) => {
    if (i < config.inputs.length) {
      for (const v of valuesOf(config.inputs[i])) visit(i + 1, { ...values, [config.inputs[i].id]: v });
      return;
    }
    const all = outcomes(config, values, used);
    if (!all) {
      // One example is enough; thousands of combinations can share a gap.
      if (![...found].some((f) => f.startsWith("no result"))) found.add(`no result for ${JSON.stringify(values)}`);
      return;
    }
    for (const { run } of all) {
      run.path.slice(1).forEach((to, k) => {
        if (!edges.has(`${run.path[k]}>${to}`)) found.add(`a run goes ${run.path[k]} → ${to}, which is not an edge`);
      });
    }
  };
  visit(0, {});
  config.rules.forEach((_, i) => {
    if (!used.has(i)) found.add(`rules.${i}: never used (an earlier rule always gives the result first)`);
  });
  return [...found];
}

function checkCase(config: FlowConfig, c: FlowCase, i: number): string[] {
  const where = `cases.${i} ${JSON.stringify(c.with)}`;
  if (c.status === undefined && c.reaches === undefined && c.at === undefined && !c.split) return [`${where}: expects nothing`];
  for (const [id, v] of Object.entries(c.with)) {
    const input = config.inputs.find((x) => x.id === id);
    if (!input || !valuesOf(input).includes(v)) return [`${where}: ${id} cannot be ${JSON.stringify(v)}`];
  }
  const all = outcomes(config, { ...defaults(config), ...c.with })!; // checkFlow proved there is a result
  const errs: string[] = [];
  const expect = (what: string, want: string, got: string) => {
    if (want !== got) errs.push(`${where}: expected ${what} ${want}, got ${got}`);
  };
  const each = (f: (r: (typeof all)[number]["run"]) => string) => [...new Set(all.map((o) => f(o.run)))].join(" / ");
  if (c.status !== undefined) expect("status", c.status, each((r) => r.result.status));
  if (c.reaches !== undefined) expect("to reach", c.reaches, each((r) => r.path[r.path.length - 1]));
  if (c.at !== undefined) expect("the problem at", c.at, each((r) => r.result.at ?? "(nowhere)"));
  if (c.split) {
    const show = (xs: [string, number][]) => xs.sort(([a], [b]) => a.localeCompare(b)).map(([k, n]) => `${k} ${Math.round(n)}%`).join(", ");
    expect("split", show(Object.entries(c.split)), show(all.map((o) => [o.run.label, o.share * 100])));
  }
  return errs;
}

// ── Calculator ──────────────────────────────────────────────────────────

const MAX_TRIED = 3000;

function calcValuesOf(input: CalcInput): number[] {
  if (input.kind === "select") return input.options.map((o) => o.value);
  return valuesOf(input).map((v) => Number(Number(v).toPrecision(12)));
}

/** Every combination when there are few, else an even spread of them plus the corners. */
function combinations(config: CalcConfig): Scope[] {
  const all = config.inputs.map(calcValuesOf);
  const pick = (from: number[][], n: number): Scope =>
    Object.fromEntries(
      from.map((vs, k) => {
        const v = vs[n % vs.length];
        n = Math.floor(n / vs.length);
        return [config.inputs[k].id, v];
      }),
    );
  const size = all.reduce((n, vs) => n * vs.length, 1);
  const stride = Math.max(1, Math.floor(size / MAX_TRIED));
  const spread = Array.from({ length: Math.min(size, MAX_TRIED) }, (_, i) => pick(all, i * stride + (stride > 1 ? i % stride : 0)));
  const ends = all.map((vs) => [...new Set([vs[0], vs[vs.length - 1]])]);
  const corners = Array.from({ length: Math.min(ends.reduce((n, vs) => n * vs.length, 1), MAX_TRIED) }, (_, i) => pick(ends, i));
  // One input at a time from the defaults: what a Learner does first.
  const single = config.inputs.flatMap((input, k) => all[k].map((v) => ({ ...calcDefaults(config), [input.id]: v })));
  return [...single, ...corners, ...spread];
}

function checkCalc(config: CalcConfig): string[] {
  const errs: string[] = [];
  const names = [...config.inputs, ...config.values].map((i) => i.id);
  for (const d of duplicates(names)) errs.push(`"${d}" is used twice`);
  for (const i of config.inputs) {
    if (!calcValuesOf(i).includes(calcDefaults(config)[i.id])) errs.push(`input "${i.id}": default is not one of its values`);
  }
  const known = new Set(config.inputs.map((i) => i.id));
  const need = (formula: string | undefined, where: string, extra?: string) => {
    for (const n of formula === undefined ? [] : parseFormula(formula).names) {
      if (!known.has(n) && n !== extra) errs.push(`${where}: unknown name "${n}"${names.includes(n) ? " (defined further down)" : ""}`);
    }
  };
  for (const v of config.values) {
    need(v.formula, `value "${v.id}"`);
    known.add(v.id);
  }
  const { chart } = config;
  for (const r of (chart?.kind !== "figure" && chart?.references) || []) need(r.at, `reference "${r.label}"`);
  if (chart?.kind === "line") {
    need(chart.x.min, "chart.x.min");
    need(chart.x.max, "chart.x.max");
    for (const s of chart.series) need(s.formula, `series "${s.label}"`, "x");
    for (const m of chart.marks ?? []) for (const f of [m.x, m.y]) need(f, `mark "${m.label}"`);
    for (const d of duplicates(chart.series.map((s) => s.label))) errs.push(`series "${d}" is used twice`);
  } else if (chart?.kind === "figure") {
    const spots = Object.entries(chart.points).map(([id, at]): [string, typeof at] => [`point "${id}"`, at]);
    chart.shapes.forEach((s, i) => {
      const where = `shapes.${i}`;
      for (const at of spotsOf(s)) {
        if (typeof at !== "string") spots.push([where, at]);
        else if (!Object.hasOwn(chart.points, at)) errs.push(`${where}: unknown point "${at}"`);
      }
      need(s.when, where);
      if (s.kind === "circle" || s.kind === "sector") need(s.r, where);
      if (s.kind === "sector") for (const f of [s.from, s.to]) need(f, where);
      const label = s.kind === "text" ? s.text : s.kind === "circle" ? "" : (s.label ?? "");
      for (const [, id] of label.matchAll(/\{\{([^}]*)\}\}/g)) if (!known.has(id)) errs.push(`${where}: unknown name "${id}" in text`);
    });
    for (const [where, at] of spots) for (const f of at) need(f, where);
    if (!(chart.x[1] > chart.x[0] && chart.y[1] > chart.y[0])) errs.push("chart: x and y are [low, high]");
  } else if (chart) {
    for (const b of chart.bars) for (const f of [b.from, b.to, b.highlight]) need(f, `bar "${b.label}"`);
    for (const d of duplicates(chart.bars.map((b) => b.label))) errs.push(`bar "${d}" is used twice`);
    if (chart.bars.some((b) => b.highlight !== undefined) !== (chart.highlight !== undefined)) errs.push("chart: `highlight` on bars needs the chart's `highlight` label, and the other way round");
  }
  config.messages.forEach((m, i) => {
    need(m.when, `messages.${i}`);
    for (const [, id] of m.text.matchAll(/\{\{([^}]*)\}\}/g)) if (!known.has(id)) errs.push(`messages.${i}: unknown name "${id}" in text`);
  });
  if (errs.length > 0) return errs;

  const shown = new Set<unknown>();
  const found = new Map<string, string>(); // one example of each problem is enough
  const report = (problem: string, inputs: Scope) => {
    if (!found.has(problem)) found.set(problem, `${problem} for ${JSON.stringify(inputs)}`);
  };
  for (const inputs of combinations(config)) {
    const scope = compute(config, inputs);
    for (const v of config.values) {
      if (v.none === undefined && !Number.isFinite(scope[v.id])) report(`value "${v.id}" has no number (set \`none\` if that is right)`, inputs);
    }
    const message = pickMessage(config, scope);
    if (message) shown.add(message);
    else report("no message", inputs);
    if (chart?.kind === "line") {
      const xs = samplesOf(chart, scope);
      if (xs.length < 2) report("the chart has no x range", inputs);
      for (const s of chart.series) {
        if (xs.filter((x) => Number.isFinite(evaluate(s.formula, { ...scope, x }))).length < 2) report(`series "${s.label}" has no line`, inputs);
      }
    } else if (chart?.kind === "figure") {
      for (const p of figureProblems(chart, scope)) report(p, inputs);
    } else {
      for (const b of chart?.bars ?? []) {
        if (![b.to, b.from ?? "0"].every((f) => Number.isFinite(evaluate(f, scope)))) report(`bar "${b.label}" has no number`, inputs);
      }
    }
  }
  config.messages.forEach((m, i) => {
    if (!shown.has(m)) found.set(`messages.${i}`, `messages.${i}: never shown`);
  });
  return [...found.values()];
}

/** Shapes without a position, and ones drawn outside the window (only lines may leave it). */
function figureProblems(chart: FigureChart, scope: Scope): string[] {
  const inside = (v: number, [lo, hi]: [number, number]) => v >= lo - 1e-6 && v <= hi + 1e-6;
  return chart.shapes.flatMap((s, i) => {
    if (!isDrawn(s, scope)) return [];
    const r = s.kind === "circle" || s.kind === "sector" ? evaluate(s.r, scope) : 0;
    const more = s.kind === "sector" ? [evaluate(s.from, scope), evaluate(s.to, scope)] : [];
    const at = spotsOf(s).map((p) => locate(chart, p, scope));
    if (![r, ...more, ...at.flat()].every(Number.isFinite) || r < 0) return [`shapes.${i} (${s.kind}) has no position`];
    const reach = s.kind === "circle" ? r : 0;
    const fits = at.every(([x, y]) => inside(x - reach, chart.x) && inside(x + reach, chart.x) && inside(y - reach, chart.y) && inside(y + reach, chart.y));
    return fits || s.kind === "line" ? [] : [`shapes.${i} (${s.kind}) is outside the figure`];
  });
}

// ── Annotated Passage ───────────────────────────────────────────────────

function checkPassages(config: PassageConfig): string[] {
  const roles = config.roles.map((r) => r.id);
  const errs = [...duplicates(roles), ...duplicates(config.passages.map((p) => p.label))].map((n) => `"${n}" is used twice`);
  const used = new Set<string>();
  config.passages.forEach((p, i) => {
    const where = `passages.${i}`;
    const ids = p.parts.flatMap((x) => x.id ?? []);
    for (const d of duplicates(ids)) errs.push(`${where}: part "${d}" is used twice`);
    for (const x of p.parts) {
      if (x.role === undefined) continue;
      if (!roles.includes(x.role)) errs.push(`${where}: unknown role "${x.role}"`);
      used.add(x.role);
    }
    if (p.parts.every((x) => x.role === undefined) && !p.statements) errs.push(`${where}: nothing to explore; give a part a role or add statements`);
    for (const s of p.statements ?? []) for (const f of s.from ?? []) if (!ids.includes(f)) errs.push(`${where}: unknown part "${f}"`);
    if (p.statements && !config.verdicts) errs.push("statements need `verdicts`");
  });
  for (const r of roles) if (!used.has(r)) errs.push(`role "${r}" is never used`);
  return [...new Set(errs)];
}

function checkCalcCase(config: CalcConfig, c: CalcCase, i: number): string[] {
  const where = `cases.${i} ${JSON.stringify(c.with)}`;
  for (const [id, v] of Object.entries(c.with)) {
    const input = config.inputs.find((x) => x.id === id);
    if (!input || !calcValuesOf(input).includes(v)) return [`${where}: ${id} cannot be ${v}`];
  }
  const scope = compute(config, { ...calcDefaults(config), ...c.with });
  const errs: string[] = [];
  if (Object.keys(c.values).length === 0) errs.push(`${where}: expects nothing`);
  for (const [id, want] of Object.entries(c.values)) {
    const v = config.values.find((x) => x.id === id);
    if (!v) {
      errs.push(`${where}: no value "${id}"`);
      continue;
    }
    const got = Number.isFinite(scope[id]) ? Number(scope[id].toFixed(v.digits)) : "none";
    if (got === "none" || want === "none" ? got !== want : Math.abs(got - want) > 1e-9) errs.push(`${where}: expected ${id} ${want}, got ${got}`);
  }
  const tone = pickMessage(config, scope)!.tone; // checkCalc proved there is a message
  if (c.tone !== undefined && c.tone !== tone) errs.push(`${where}: expected tone ${c.tone}, got ${tone}`);
  return errs;
}
