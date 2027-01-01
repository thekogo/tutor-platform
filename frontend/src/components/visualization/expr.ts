/**
 * Formulas for the Calculator: a small parser, so that a Lesson's text is never run as code.
 *
 * Numbers, names, + - * / ^, comparisons (1 or 0), `and`, `or`, `if(test, a, b)`,
 * `sum(i, from, to, term)`, `root(r, from, to, f)` (where f crosses 0) and the functions below. Anything undefined is NaN, never an exception.
 */
export type Scope = Record<string, number>;
type Node = (scope: Scope) => number;
export type Formula = { value: Node; /** Names it reads from outside itself. */ names: string[] };

const MAX_TERMS = 1000;

const FUNCTIONS: Record<string, { args: number | "many"; fn: (...xs: number[]) => number }> = {
  min: { args: "many", fn: Math.min },
  max: { args: "many", fn: Math.max },
  abs: { args: 1, fn: Math.abs },
  sqrt: { args: 1, fn: Math.sqrt },
  exp: { args: 1, fn: Math.exp },
  ln: { args: 1, fn: Math.log },
  floor: { args: 1, fn: Math.floor },
  ceil: { args: 1, fn: (x) => Math.ceil(x - 1e-9) }, // 3.0000000001 came from rounding, not from needing a 4th
  round: { args: 1, fn: Math.round },
  mod: { args: 2, fn: (a, b) => a - b * Math.floor(a / b) },
  normcdf: { args: 1, fn: normcdf },
};
export const RESERVED = new Set([...Object.keys(FUNCTIONS), "if", "sum", "root", "and", "or"]);

/** Standard normal P(Z < z), Zelen & Severo's approximation (error < 1e-7). */
function normcdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const tail =
    (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) *
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - tail : tail;
}

function sum(term: (k: number) => number, from: number, to: number): number {
  if (!(to - from < MAX_TERMS)) return NaN;
  let total = 0;
  for (let k = from; k <= to; k++) total += term(k);
  return total;
}

/** Bisection; NaN unless f has opposite signs at the two ends. */
function root(f: (r: number) => number, lo: number, hi: number): number {
  const sign = Math.sign(f(lo));
  if (sign === 0) return lo;
  if (!(sign * f(hi) <= 0)) return NaN;
  for (let n = 0; n < 60; n++) {
    const mid = (lo + hi) / 2;
    if (Math.sign(f(mid)) === sign) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const BINARY: Record<string, { power: number; fn: (a: number, b: number) => number }> = {
  or: { power: 1, fn: (a, b) => (a !== 0 || b !== 0 ? 1 : 0) },
  and: { power: 2, fn: (a, b) => (a !== 0 && b !== 0 ? 1 : 0) },
  "==": { power: 3, fn: (a, b) => (a === b ? 1 : 0) },
  "!=": { power: 3, fn: (a, b) => (a !== b ? 1 : 0) },
  "<": { power: 3, fn: (a, b) => (a < b ? 1 : 0) },
  "<=": { power: 3, fn: (a, b) => (a <= b ? 1 : 0) },
  ">": { power: 3, fn: (a, b) => (a > b ? 1 : 0) },
  ">=": { power: 3, fn: (a, b) => (a >= b ? 1 : 0) },
  "+": { power: 4, fn: (a, b) => a + b },
  "-": { power: 4, fn: (a, b) => a - b },
  "*": { power: 5, fn: (a, b) => a * b },
  "/": { power: 5, fn: (a, b) => a / b },
  "^": { power: 7, fn: (a, b) => a ** b },
};
const NEGATE = 6; // -2^2 is -4

const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([a-z][a-z0-9_]*)|(==|!=|<=|>=|[-+*/^<>(),]))/y;

const cache = new Map<string, Formula>();

/** Throws an Error with a readable message on a syntax error. */
export function parseFormula(source: string): Formula {
  const known = cache.get(source);
  if (known) return known;
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  const end = source.trimEnd().length;
  while (TOKEN.lastIndex < end) {
    const at = TOKEN.lastIndex;
    const m = TOKEN.exec(source);
    if (!m) throw new Error(`cannot read "${source.slice(at).trim()}"`);
    tokens.push(m[0].trim());
  }
  const formula = new Parser(tokens).parse();
  cache.set(source, formula);
  return formula;
}

/** The formula's number, NaN when it has none. */
export function evaluate(source: string, scope: Scope): number {
  return parseFormula(source).value(scope);
}

class Parser {
  private at = 0;
  private names = new Set<string>();
  /** Variables of the sums and roots around the current position. */
  private bound: string[] = [];

  constructor(private tokens: string[]) {}

  parse(): Formula {
    const value = this.expression(0);
    if (this.at < this.tokens.length) throw new Error(`unexpected "${this.tokens[this.at]}"`);
    return { value, names: [...this.names] };
  }

  private next(): string {
    const t = this.tokens[this.at++];
    if (t === undefined) throw new Error("ends too early");
    return t;
  }

  private expect(t: string) {
    const got = this.next();
    if (got !== t) throw new Error(`expected "${t}", got "${got}"`);
  }

  private expression(power: number): Node {
    let left = this.operand();
    for (;;) {
      const t = this.tokens[this.at];
      const op = t !== undefined && Object.hasOwn(BINARY, t) ? BINARY[t] : undefined;
      if (!op || op.power <= power) return left;
      this.at++;
      const a = left;
      const b = this.expression(t === "^" ? op.power - 1 : op.power); // 2^3^2 is 2^(3^2)
      left = (s) => op.fn(a(s), b(s));
    }
  }

  private operand(): Node {
    const t = this.next();
    if (/^\d/.test(t)) {
      const n = Number(t);
      return () => n;
    }
    if (t === "-") {
      const x = this.expression(NEGATE);
      return (s) => -x(s);
    }
    if (t === "(") {
      const x = this.expression(0);
      this.expect(")");
      return x;
    }
    if (!/^[a-z]/.test(t) || t === "and" || t === "or") throw new Error(`unexpected "${t}"`);
    if (this.tokens[this.at] === "(") return this.call(t);
    if (RESERVED.has(t)) throw new Error(`"${t}" needs (...)`);
    if (!this.bound.includes(t)) this.names.add(t);
    return (s) => (Object.hasOwn(s, t) ? s[t] : NaN);
  }

  private call(name: string): Node {
    this.expect("(");
    if (name === "sum" || name === "root") {
      const i = this.next();
      if (!/^[a-z]/.test(i) || RESERVED.has(i)) throw new Error(`"${i}" cannot be the variable of ${name}`);
      this.expect(",");
      const from = this.expression(0);
      this.expect(",");
      const to = this.expression(0);
      this.expect(",");
      this.bound.push(i);
      const body = this.expression(0);
      this.bound.pop();
      this.expect(")");
      return (s) => (name === "sum" ? sum : root)((k) => body({ ...s, [i]: k }), from(s), to(s));
    }
    const args = [this.expression(0)];
    while (this.tokens[this.at] === ",") {
      this.at++;
      args.push(this.expression(0));
    }
    this.expect(")");
    const needs = (n: number) => {
      if (args.length !== n) throw new Error(`${name} takes ${n} arguments, got ${args.length}`);
    };
    if (name === "if") {
      needs(3);
      return (s) => {
        const test = args[0](s);
        return Number.isNaN(test) ? NaN : args[test !== 0 ? 1 : 2](s);
      };
    }
    if (!Object.hasOwn(FUNCTIONS, name)) throw new Error(`no function "${name}"`);
    const { args: count, fn } = FUNCTIONS[name];
    if (count !== "many") needs(count);
    return (s) => fn(...args.map((a) => a(s)));
  }
}
