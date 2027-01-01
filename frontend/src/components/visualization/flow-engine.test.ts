// @vitest-environment node
import { describe, expect, it } from "vitest";
import { routing } from "./fixtures";
import { defaults, draw, likeliest, matches, outcomes, type Values } from "./flow-engine";
import { visualizationSchema, type FlowConfig, type When } from "./schema";

function parse(): FlowConfig {
  const v = visualizationSchema.parse({ type: routing.type, title: routing.title, description: routing.description, config: routing.config });
  if (v.type !== "flow-simulator") throw new Error("not a flow");
  return v.config;
}

const config = parse();
const run = (values: Values = {}) => outcomes(config, { ...defaults(config), ...values })!;
const shares = (values: Values) => run(values).map((o) => [o.run.label, o.share]);

describe("defaults", () => {
  it("takes the authored default", () => {
    expect(defaults(config)).toEqual({ dest: "10.1.1.5", weight: 50, "link-down": false });
  });

  it("falls back to the first option and off", () => {
    const inputs: FlowConfig["inputs"] = [
      { id: "a", kind: "select", label: "A", options: ["x", "y"] },
      { id: "b", kind: "select", label: "B", options: ["x", "y"], default: "y" },
      { id: "c", kind: "toggle", label: "C" },
      { id: "d", kind: "toggle", label: "D", default: true },
    ];
    expect(defaults({ ...config, inputs })).toEqual({ a: "x", b: "y", c: false, d: true });
  });
});

describe("matches", () => {
  const values: Values = { s: "b", n: 50, t: true };

  it.each<[When | undefined, boolean]>([
    [undefined, true],
    [{}, true],
    [{ s: "b" }, true],
    [{ s: "a" }, false],
    [{ t: true }, true],
    [{ t: false }, false],
    [{ s: ["a", "b"] }, true],
    [{ s: ["a", "c"] }, false],
    [{ s: { not: "a" } }, true],
    [{ s: { not: "b" } }, false],
    [{ s: { not: ["a", "c"] } }, true],
    [{ s: { not: ["a", "b"] } }, false],
    [{ n: { min: 50 } }, true],
    [{ n: { min: 51 } }, false],
    [{ n: { max: 50 } }, true],
    [{ n: { max: 49 } }, false],
    [{ n: { min: 0, max: 100 } }, true],
    [{ s: { min: 0 } }, false],
    [{ s: "b", n: 50 }, true],
    [{ s: "b", n: 0 }, false],
  ])("%j is %s", (when, expected) => {
    expect(matches(when, values)).toBe(expected);
  });
});

describe("outcomes", () => {
  it("adds up go and steps until the first result", () => {
    const [only, ...rest] = run();
    expect(rest).toEqual([]);
    expect(only.share).toBe(1);
    expect(only.run.path).toEqual(["pc", "router", "lan"]);
    expect(only.run.steps).toEqual([
      { text: "The packet for `10.1.1.5` reaches R1.", problem: false },
      { text: "Both 10.0.0.0/8 and 10.1.1.0/24 match; the longer /24 wins.", problem: false },
    ]);
    expect(only.run.result.status).toBe("Delivered");
    expect(only.run.label).toBe("Delivered");
  });

  it("stops at an earlier result and keeps its problem step", () => {
    const [{ run: r }] = run({ "link-down": true });
    expect(r.result).toMatchObject({ status: "Link down", at: "lan" });
    expect(r.steps.at(-1)).toEqual({ text: "The interface to the LAN is down.", problem: true });
    expect(r.steps).toHaveLength(3);
  });

  it("fills {{input}} in steps and the summary", () => {
    const [, b] = run({ dest: "192.0.2.9" });
    expect(b.run.steps.map((s) => s.text)).toContain("ISP B takes 50% of the flows.");
    expect(b.run.result.summary).toBe("`192.0.2.9` leaves through ISP B.");
  });

  it("does not change the config when filling", () => {
    run({ dest: "192.0.2.9" });
    expect(config.rules[0].steps).toEqual(["The packet for `{{dest}}` reaches R1."]);
  });

  it("splits by weight, outOf taking what the input leaves", () => {
    const dest = "192.0.2.9";
    expect(shares({ dest })).toEqual([
      ["ISP A", 0.5],
      ["ISP B", 0.5],
    ]);
    expect(shares({ dest, weight: 25 })).toEqual([
      ["ISP A", 0.75],
      ["ISP B", 0.25],
    ]);
    expect(shares({ dest, weight: 0 })).toEqual([["ISP A", 1]]);
    expect(shares({ dest, weight: 100 })).toEqual([["ISP B", 1]]);
  });

  it("gives each split outcome its own path", () => {
    expect(run({ dest: "192.0.2.9" }).map((o) => o.run.path)).toEqual([
      ["pc", "router", "isp-a"],
      ["pc", "router", "isp-b"],
    ]);
  });

  it("is null when no rule gives a result", () => {
    const partial = { ...config, rules: config.rules.slice(0, 2) };
    expect(outcomes(partial, defaults(config))).toBeNull();
  });

  it("collects the rules used", () => {
    const used = new Set<number>();
    outcomes(config, defaults(config), used);
    expect([...used]).toEqual([0, 1, 3]);
  });
});

describe("likeliest", () => {
  it("picks the largest share", () => {
    expect(likeliest(run({ dest: "192.0.2.9", weight: 75 })).label).toBe("ISP B");
  });

  it("picks the first on a tie", () => {
    expect(likeliest(run({ dest: "192.0.2.9" })).label).toBe("ISP A");
  });
});

describe("draw", () => {
  const all = run({ dest: "192.0.2.9", weight: 75 }); // ISP A 0.25, ISP B 0.75

  it.each([
    [0, "ISP A"],
    [0.2499999, "ISP A"],
    [0.25, "ISP B"],
    [0.9999999, "ISP B"],
    [1, "ISP B"],
  ])("draws %f as %s", (random, label) => {
    expect(draw(all, () => random).label).toBe(label);
  });
});
