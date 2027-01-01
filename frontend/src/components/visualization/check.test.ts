// @vitest-environment node
import { describe, expect, it } from "vitest";
import { checkAuthored } from "./check";
import { code, options, routing } from "./fixtures";

type Flow = typeof routing;

function broken(change: (f: Flow) => void): string[] {
  const f = structuredClone(routing);
  change(f);
  return checkAuthored(f);
}

describe("checkAuthored", () => {
  it.each([routing, code, options])("accepts the $type fixture", (fixture) => {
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
    expect(checkAuthored({ ...fixture, cases: [] })).toEqual(["cases: only a flow-simulator has expected cases"]);
  });
});
