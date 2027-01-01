// @vitest-environment node
import { describe, expect, it } from "vitest";
import { checkAuthored } from "./check";
import { code, loan, options, routing, subnets, passage } from "./fixtures";

type Flow = typeof routing;

function broken(change: (f: Flow) => void): string[] {
  const f = structuredClone(routing);
  change(f);
  return checkAuthored(f);
}

describe("checkAuthored", () => {
  it.each([routing, code, options, loan, subnets])("accepts the $type fixture", (fixture) => {
    expect(checkAuthored(fixture)).toEqual([]);
  });

  it.each([null, "text"])("rejects %j", (raw) => {
    expect(checkAuthored(raw)).toEqual(["not an object"]);
  });

  it.each<[string, (f: Flow) => void, string]>([
    ["a misspelt key", (f) => Object.assign(f.config.rules[0], { stpes: [] }), 'config.rules.0: Unrecognized key: "stpes"'],
    ["an unknown node in go", (f) => (f.config.rules[0].go = ["router", "switch"]), 'rules.0: unknown node "switch"'],
    ["a missing edge", (f) => f.config.edges.pop(), "a run goes router → branch, which is not an edge"],
    ["an unknown input in when", (f) => (f.config.rules[1].when = { dst: "10.1.1.5" }), 'rules.1: unknown input "dst"'],
    ["an impossible value", (f) => (f.config.rules[4].when = { dest: "8.8.8.8" }), 'rules.4: dest can never be "8.8.8.8"'],
    ["a value off the range's steps", (f) => (f.config.rules[1].when = { weight: 25 }), "rules.1: weight can never be 25"],
    ["min/max on a select", (f) => (f.config.rules[1].when = { dest: { min: 1 } }), 'rules.1: min/max needs a range input, "dest" is not one'],
    ["a dead rule", (f) => f.config.rules.push({ steps: ["Too late."] }), "rules.6: never used"],
    ["a combination with no result", (f) => f.config.rules.pop(), 'no result for {"dest":"192.0.2.9"'],
    ["an unknown {{input}} in a step", (f) => (f.config.rules[0].steps = ["To {{dst}}."]), 'rules.0: unknown input "dst" in text'],
    ["an unknown {{input}} in a summary", (f) => (f.config.rules[4].result!.summary = "To {{dst}}."), 'rules.4: unknown input "dst" in text'],
    ["a duplicate node", (f) => f.config.rows[1].push({ id: "pc", label: "PC again" }), 'node "pc" is used twice'],
    ["no cases", (f) => (f.cases = []), "write at least one expected case"],
    ["a case that expects nothing", (f) => (f.cases = [{ with: { dest: "10.1.2.5" } }]), 'cases.0 {"dest":"10.1.2.5"}: expects nothing'],
    ["a wrong status", (f) => (f.cases[0].status = "Branch"), "expected status Branch, got Delivered"],
    ["a wrong last node", (f) => (f.cases[0].reaches = "branch"), "expected to reach branch, got lan"],
    ["a wrong split", (f) => (f.cases[3].split = { "ISP A": 90, "ISP B": 10 }), "expected split ISP A 90%, ISP B 10%, got ISP A 50%, ISP B 50%"],
  ])("reports %s", (_, change, message) => {
    expect(broken(change)).toContainEqual(expect.stringContaining(message));
  });

  it("asks for cases when there are none at all", () => {
    expect(checkAuthored({ ...routing, cases: undefined })).toContainEqual(expect.stringContaining("write at least one expected case"));
  });

  it("reports a duplicate tab label", () => {
    const f = structuredClone(code);
    f.config.tabs[1].label = "static";
    expect(checkAuthored(f)).toEqual(['"static" is used twice']);
  });

  it("reports duplicate option and point labels", () => {
    const f = structuredClone(options);
    f.config.options[1].label = f.config.options[0].label;
    f.config.options[0].points = [
      { label: "Same", text: "a" },
      { label: "Same", text: "b" },
    ];
    expect(checkAuthored(f)).toEqual([`"${f.config.options[0].label}" is used twice`, '"Same" is used twice']);
  });

  it.each([code, options])("reports cases on an $type", (fixture) => {
    expect(checkAuthored({ ...fixture, cases: [] })).toEqual(["cases: only a flow-simulator or a calculator has expected cases"]);
  });
});

type Loan = typeof loan;

describe("checkAuthored on a calculator", () => {
  const line = (c: Loan) => c.config.chart as Extract<Loan["config"]["chart"], { kind: "line" }>;

  it.each<[string, (c: Loan) => void, string]>([
    ["a syntax error", (c) => (c.config.values[0].formula = "rate / (100"), 'formula "rate / (100": ends too early'],
    ["an unknown name", (c) => (c.config.values[0].formula = "rat / 100"), 'value "r": unknown name "rat"'],
    ["a name used before it is defined", (c) => c.config.values.reverse(), 'unknown name "pay" (defined further down)'],
    ["a name with a hyphen", (c) => (c.config.values[0].id = "a-b"), "use lowercase letters, digits and underscores"],
    ["a reserved name", (c) => (c.config.values[0].id = "x"), "is a reserved name"],
    ["a duplicate name", (c) => (c.config.values[0].id = "rate"), '"rate" is used twice'],
    ["a value without a number", (c) => (c.config.inputs[0] = { id: "rate", kind: "range", label: "Rate", min: 0, max: 10, step: 1, default: 5 }), 'value "pay" has no number (set `none` if that is right) for {"rate":0'],
    ["a default off the steps", (c) => (c.config.inputs[1] = { id: "years", kind: "range", label: "Years", min: 1, max: 9, step: 2, default: 4 }), 'input "years": default is not one of its values'],
    ["an unknown name in the chart", (c) => (line(c).series[0].formula = "x * owed"), 'series "Still owed": unknown name "owed"'],
    ["a series without numbers", (c) => (line(c).series[0].formula = "sqrt(-1 - x)"), 'series "Still owed" has no line'],
    ["an unknown name in a message", (c) => (c.config.messages[1].text = "{{payment}}"), 'messages.1: unknown name "payment" in text'],
    ["inputs without a message", (c) => c.config.messages.pop(), "no message for"],
    ["a message that is never shown", (c) => (c.config.messages[0].when = "rate > 99"), "messages.0: never shown"],
    ["no cases", (c) => (c.cases = []), "write at least one expected case"],
    ["a case off the steps", (c) => (c.cases[0].with = { rate: 5.5 }), "rate cannot be 5.5"],
    ["a wrong number", (c) => (c.cases[0].values.pay = 231), "expected pay 231, got 230.97"],
    ["a wrong tone", (c) => (c.cases[0].tone = "error"), "expected tone error, got info"],
    ["an unknown value in a case", (c) => (c.cases[0].values = { payment: 1 }), 'no value "payment"'],
    ["a case that expects nothing", (c) => (c.cases[0].values = {}), "expects nothing"],
  ])("rejects %s", (_, change, want) => {
    const c = structuredClone(loan);
    change(c);
    expect(checkAuthored(c).join("\n")).toContain(want);
  });

  it("needs a legend for highlighted bars", () => {
    const c = structuredClone(subnets);
    delete (c.config.chart as { highlight?: string }).highlight;
    expect(checkAuthored(c).join("\n")).toContain("needs the chart's `highlight` label");
  });
});

describe("checkAuthored on a figure", () => {
  const figure = (shapes: object[], points: object = { A: ["0", "0"], B: ["size", "0"], C: ["0", "3"] }) => ({
    type: "calculator",
    title: "Triangle",
    description: "A right triangle.",
    config: {
      inputs: [{ id: "size", kind: "range", label: "Size", min: 1, max: 4, step: 1, default: 4 }],
      values: [{ id: "h", label: "Hypotenuse", formula: "sqrt(size^2 + 9)" }],
      chart: { kind: "figure", label: "Triangle", x: [-1, 5], y: [-1, 4], points, shapes },
      messages: [{ tone: "info", text: "{{h}}" }],
    },
    cases: [{ values: { h: 5 } }],
  });

  it("accepts named points, formulas and a line that leaves the window", () => {
    const shapes = [
      { kind: "polygon", at: ["A", "B", "C"] },
      { kind: "angle", at: ["B", "A", "C"] },
      { kind: "line", at: [["-20", "0"], ["20", "size"]] },
      { kind: "text", at: ["1", "1"], text: "{{h}}", when: "size > 2" },
    ];
    expect(checkAuthored(figure(shapes))).toEqual([]);
  });

  it.each<[string, object[], string]>([
    ["an unknown point", [{ kind: "polygon", at: ["A", "B", "D"] }], "D"],
    ["an unknown name", [{ kind: "dot", at: ["width", "0"] }], 'unknown name "width"'],
    ["a shape outside the window", [{ kind: "dot", at: ["size * 2", "0"] }], "is outside the figure"],
    ["an unknown name in a label", [{ kind: "text", at: "A", text: "{{area}}" }], "area"],
  ])("rejects %s", (_, shapes, want) => expect(checkAuthored(figure(shapes)).join("\n")).toContain(want));
});

describe("checkAuthored on an annotated passage", () => {
  it("accepts the fixture", () => expect(checkAuthored(passage)).toEqual([]));

  it.each<[string, (p: typeof passage) => unknown, string]>([
    ["an unknown role", (p) => (p.config.passages[0].parts[0].role = "proof"), 'unknown role "proof"'],
    ["a role that is never used", (p) => p.config.roles.push({ id: "extra", label: "Extra" }), 'role "extra" is never used'],
    ["an unknown part", (p) => (p.config.passages[0].statements[0].from = ["z"]), 'unknown part "z"'],
    ["statements without verdicts", (p) => delete (p.config as { verdicts?: object }).verdicts, "statements need `verdicts`"],
  ])("rejects %s", (_, change, want) => {
    const p = structuredClone(passage);
    change(p);
    expect(checkAuthored(p).join("\n")).toContain(want);
  });
});
