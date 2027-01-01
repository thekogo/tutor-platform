// @vitest-environment node
import { describe, expect, it } from "vitest";
import { compute, formatNumber, tickLabels, ticksFor } from "./calc-engine";
import { evaluate, parseFormula } from "./expr";
import type { CalcConfig } from "./schema";

describe("formulas", () => {
  it.each<[string, number]>([
    ["1 + 2 * 3", 7],
    ["(1 + 2) * 3", 9],
    ["10 - 4 - 3", 3],
    ["2^3^2", 512],
    ["-2^2", -4],
    ["2^-1", 0.5],
    ["2 * -3", -6],
    ["a < 3 and a != 1", 1],
    ["a >= 3 or 0", 0],
    ["a + 1 == 3", 1],
    ["if(a > 1, 10, 20)", 10],
    ["if(1, 5, 1 / 0)", 5],
    ["sum(i, 1, 4, i * a)", 20],
    ["sum(i, 1, 2, sum(j, 1, i, j))", 4],
    ["sum(i, 1, 0, 1)", 0],
    ["min(3, a, 7) + max(1, 2)", 4],
    ["mod(-1, 4)", 3],
    ["ceil(0.1 * 3 / 0.1)", 3],
    ["round(2.5) + floor(2.9) + abs(-1) + sqrt(9)", 9],
    ["ln(exp(2))", 2],
    ["sin(30) + cos(60) + tan(45)", 2],
    ["asin(0.5) + acos(0.5) + atan2(1, 1)", 135],
    ["gcd(12, 18) + lcm(4, 6)", 18],
    ["comb(5, 2) + fact(4) + comb(2, 3)", 34],
    ["cos(90)", 0],
  ])("%s = %d", (source, want) => expect(evaluate(source, { a: 2 })).toBeCloseTo(want, 9));

  it("knows the normal distribution", () => {
    expect(evaluate("normcdf(0)", {})).toBeCloseTo(0.5, 6);
    expect(evaluate("normcdf(1.96)", {})).toBeCloseTo(0.9750021, 6);
    expect(evaluate("normcdf(-1)", {})).toBeCloseTo(0.1586553, 6);
  });

  it("finds where a formula crosses zero", () => {
    expect(evaluate("root(r, 0, 1, 100 - 121 / (1 + r)^2)", {})).toBeCloseTo(0.1, 9);
    expect(evaluate("root(r, 0, 1, 1 + r)", {})).toBeNaN();
  });

  it("is NaN for anything undefined", () => {
    for (const f of ["b", "0 / 0", "sqrt(-1)", "if(b, 1, 2)", "sum(i, 1, 1e9, 1)".replace("1e9", "1000000000"), "sum(i, 1, b, 1)"]) expect(evaluate(f, {}), f).toBeNaN();
  });

  it("does not reach JavaScript's own names", () => {
    expect(evaluate("constructor", {})).toBeNaN();
    expect(() => parseFormula("constructor(1)")).toThrow('no function "constructor"');
    expect(() => parseFormula("a.b")).toThrow("cannot read");
  });

  it.each([
    ["", "ends too early"],
    ["1 +", "ends too early"],
    ["1 2", 'unexpected "2"'],
    ["min", '"min" needs (...)'],
    ["sqrt(1, 2)", "sqrt takes 1 arguments, got 2"],
    ["sum(1, 2, 3, 4)", '"1" cannot be the variable of sum'],
    ["A", "cannot read"],
  ])("rejects %j", (source, want) => expect(() => parseFormula(source)).toThrow(want));

  it("names what it reads, not its own variables", () => {
    expect(parseFormula("sum(i, 1, n, i * k)").names).toEqual(["n", "k"]);
  });
});

describe("numbers on the chart", () => {
  it("formats", () => {
    expect(formatNumber(1234567.891, 2)).toBe("1,234,567.89");
    expect(formatNumber(-1200)).toBe("−1,200");
    expect(formatNumber(-0.001, 2)).toBe("0.00");
  });

  it("picks round ticks in one style", () => {
    expect(ticksFor(0, 97)).toEqual([0, 20, 40, 60, 80, 100]);
    expect(ticksFor(-30, 120)).toEqual([-50, 0, 50, 100, 150]);
    expect(ticksFor(0, 0).length).toBeGreaterThan(1);
    expect(tickLabels([0, 500, 1000])).toEqual(["0", "500", "1,000"]);
    expect(tickLabels([0, 500000, 1000000])).toEqual(["0", "0.5M", "1.0M"]);
  });

  it("computes each value from the ones above", () => {
    const config = { values: [{ id: "a", formula: "n * 2" }, { id: "b", formula: "a + 1" }] } as unknown as CalcConfig;
    expect(compute(config, { n: 3 })).toEqual({ n: 3, a: 6, b: 7 });
  });
});
