/**
 * Checks an authored Visualization beyond its shape: references resolve, every
 * combination of inputs ends in a result, no rule is dead, and the author's
 * expected cases hold. Used by the content tests, not shipped to the browser.
 */
import { defaults, outcomes, type Values } from "./flow-engine";
import { flowCaseSchema, visualizationSchema, type FlowCase, type FlowConfig, type FlowInput, type Scalar, type When } from "./schema";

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
  if (cases !== undefined) return ["cases: only a flow-simulator has expected cases"];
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
