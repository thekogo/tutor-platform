import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Markdown } from "../Markdown";
import { code, loan, options, routing, subnets, passage } from "./fixtures";

const flow = { ...routing, cases: undefined }; // dropped by JSON.stringify
const fence = (source: string, language = "visualization") => `\`\`\`${language}\n${source}\n\`\`\``;

function show(block: object | string) {
  const source = typeof block === "string" ? block : JSON.stringify(block);
  return render(<Markdown lesson>{`ก่อนภาพ\n\n${fence(source)}\n\nหลังภาพ`}</Markdown>);
}

const node = (id: string) => screen.getByTestId("flow-diagram").querySelector(`[data-node="${id}"]`);

// jsdom has no SVG geometry, so ask for reduced motion to skip the animation.
beforeEach(() => vi.stubGlobal("matchMedia", () => ({ matches: true })));
afterEach(() => vi.unstubAllGlobals());

describe("Flow Simulator", () => {
  it("shows the initial result, then follows the select", async () => {
    const user = userEvent.setup();
    show(flow);
    expect(await screen.findByTestId("flow-result")).toHaveTextContent("Delivered");
    expect(screen.getByTestId("flow-steps")).toHaveTextContent("the longer /24 wins");

    await user.selectOptions(screen.getByLabelText("Destination"), "10.1.2.5");
    expect(screen.getByTestId("flow-result")).toHaveTextContent("Branch");
    expect(screen.getByTestId("flow-steps")).toHaveTextContent("10.1.2.0/24 is the longest match.");
    expect(screen.getByTestId("flow-steps")).not.toHaveTextContent("the longer /24 wins");
  });

  it("marks the visited nodes and the problem node", async () => {
    const user = userEvent.setup();
    show(flow);
    await screen.findByTestId("flow-result");
    expect(node("lan")).toHaveAttribute("data-state", "visited");

    await user.click(screen.getByLabelText("The LAN link is down"));
    expect(screen.getByTestId("flow-result")).toHaveTextContent("Link down");
    expect(node("lan")).toHaveAttribute("data-state", "problem");
    expect(node("pc")).toHaveAttribute("data-state", "visited");
    expect(node("router")).toHaveAttribute("data-state", "visited");
    expect(node("branch")).not.toHaveAttribute("data-state");
  });

  it("tallies 100 sends", async () => {
    const user = userEvent.setup();
    show(flow);
    await screen.findByTestId("flow-result");
    await user.selectOptions(screen.getByLabelText("Destination"), "192.0.2.9");
    await user.click(screen.getByTestId("flow-send-many"));

    const tally = screen.getByTestId("flow-tally");
    const counts = within(tally)
      .getAllByRole("definition")
      .map((d) => Number(d.textContent));
    expect(counts).toHaveLength(2);
    expect(counts.reduce((a, b) => a + b)).toBe(100);
    expect(tally).toHaveTextContent("ISP A");
    expect(tally).toHaveTextContent("ISP B");
  });

  it("reset restores the defaults", async () => {
    const user = userEvent.setup();
    show(flow);
    await screen.findByTestId("flow-result");
    await user.selectOptions(screen.getByLabelText("Destination"), "192.0.2.9");
    await user.click(screen.getByLabelText("The LAN link is down"));
    await user.click(screen.getByTestId("flow-send-many"));

    await user.click(screen.getByTestId("flow-reset"));
    expect(screen.getByLabelText("Destination")).toHaveValue("10.1.1.5");
    expect(screen.getByLabelText("The LAN link is down")).not.toBeChecked();
    expect(screen.queryByTestId("flow-tally")).toBeNull();
    expect(screen.getByTestId("flow-result")).toHaveTextContent("Delivered");
  });

  it("has no send-many button without a split", async () => {
    show({ ...flow, config: { ...flow.config, rules: flow.config.rules.filter((r) => !r.split) } });
    expect(await screen.findByTestId("flow-send")).toBeInTheDocument();
    expect(screen.queryByTestId("flow-send-many")).toBeNull();
  });
});

describe("Annotated Code", () => {
  it("switches tabs", async () => {
    const user = userEvent.setup();
    show(code);
    const shown = await screen.findByTestId("annotated-code");
    expect(shown).toHaveTextContent("ip route 10.1.2.0");

    await user.click(screen.getByRole("button", { name: "default" }));
    expect(screen.getByTestId("annotated-code")).toHaveTextContent("ip route 0.0.0.0 0.0.0.0 203.0.113.1");
    expect(screen.getByTestId("annotated-code")).not.toHaveTextContent("ip route 10.1.2.0");
  });

  it("copies the joined blocks with a trailing newline", async () => {
    const user = userEvent.setup();
    show(code);
    await user.click(await screen.findByTestId("copy-code"));
    expect(await navigator.clipboard.readText()).toBe("configure terminal\nip route 10.1.2.0 255.255.255.0 10.0.0.2\n");
    expect(screen.getByTestId("copy-code")).toHaveTextContent("คัดลอกแล้ว");
  });
});

describe("Option Switcher", () => {
  it("moves aria-pressed and changes the details", async () => {
    const user = userEvent.setup();
    show(options);
    const ospf = await screen.findByRole("button", { name: "OSPF" });
    const fixed = screen.getByRole("button", { name: "Static" });
    expect(fixed).toHaveAttribute("aria-pressed", "true");
    expect(ospf).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("option-detail")).toHaveTextContent("Every route is typed by hand.");

    await user.click(ospf);
    expect(ospf).toHaveAttribute("aria-pressed", "true");
    expect(fixed).toHaveAttribute("aria-pressed", "false");
    const detail = screen.getByTestId("option-detail");
    expect(detail).toHaveTextContent("router ospf 1");
    expect(detail).toHaveTextContent("Area 0");
    expect(detail).toHaveTextContent("Neighbours share routes.");
    expect(detail).not.toHaveTextContent("Every route is typed by hand.");
  });
});

describe("Calculator", () => {
  const value = (id: string) => screen.getByTestId("calc-values").querySelector(`[data-value="${id}"] dd`);

  it("recomputes values and message from the inputs, and resets", async () => {
    const user = userEvent.setup();
    show({ ...loan, cases: undefined });
    await screen.findByTestId("calc-values");
    expect(value("pay")).toHaveTextContent("230.97 baht");
    expect(value("doubled")).toHaveTextContent("never");
    expect(value("r")).toBeNull(); // no label: a hidden step
    expect(screen.getByTestId("calc-message")).toHaveTextContent("You pay 230.97 baht every year at 5%.");

    await user.selectOptions(screen.getByLabelText("Years"), "10 years");
    fireEvent.change(screen.getByRole("slider"), { target: { value: "10" } });
    expect(screen.getByText("Interest rate: 10%")).toBeInTheDocument();
    expect(value("pay")).toHaveTextContent("162.75 baht");
    expect(screen.getByTestId("calc-message")).toHaveTextContent("more than half the loan");

    await user.click(screen.getByTestId("calc-reset"));
    expect(value("pay")).toHaveTextContent("230.97 baht");
  });

  it("reads the chart out by keyboard and as a table", async () => {
    const user = userEvent.setup();
    show({ ...loan, cases: undefined });
    const table = await screen.findByTestId("chart-table");
    const last = within(table).getAllByRole("row", { hidden: true }).at(-1)!;
    expect([...last.children].map((c) => c.textContent)).toEqual(["5", "0 baht", "1,155 baht", "1,000 baht"]);

    screen.getByRole("img", { name: /Amount/ }).focus();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    const tip = screen.getByTestId("chart-tooltip");
    expect(tip).toHaveTextContent("Year 2");
    expect(tip).toHaveTextContent("629 baht Still owed");
    expect(tip).toHaveTextContent("462 baht Paid so far");
  });

  it("draws bars with the reference and the highlight", async () => {
    const user = userEvent.setup();
    show({ ...subnets, cases: undefined });
    const chart = await screen.findByTestId("bar-chart");
    expect(chart).toHaveTextContent("Usable 62");
    const bar = () => chart.querySelector<HTMLElement>('[data-bar="Sales"] [title]')!.style.background;
    const before = bar();
    await user.click(screen.getByLabelText("Sales doubles"));
    expect(chart.querySelector('[data-bar="Sales"]')).toHaveTextContent("80");
    expect(bar()).not.toBe(before);
  });
});

describe("Annotated Passage", () => {
  it("shows a part's role and note when it is tapped, then all of them", async () => {
    const user = userEvent.setup();
    show(passage);
    const text = await screen.findByTestId("passage");
    expect(text).not.toHaveTextContent("Reason");
    await user.click(screen.getByRole("button", { name: /Rent went up/ }));
    expect(text).toHaveTextContent("Reason");
    expect(screen.getByTestId("passage-note")).toHaveTextContent("Comes first.");
    expect(text).not.toHaveTextContent("Conclusion");
    await user.click(screen.getByTestId("passage-all"));
    expect(text).toHaveTextContent("Conclusion");
  });

  it("gives the verdict and the reason for a statement", async () => {
    const user = userEvent.setup();
    show(passage);
    expect(await screen.findByText("The shop closed")).toBeInTheDocument();
    expect(screen.queryByText(/Does not follow/)).toBeNull();
    await user.click(screen.getByText("The shop closed"));
    expect(screen.getByText(/Does not follow/)).toBeInTheDocument();
    expect(screen.getByText(/It moved/)).toBeInTheDocument();
  });
});

describe("expand", () => {
  it("is a dialog until Escape, which returns focus and keeps the inputs", async () => {
    const user = userEvent.setup();
    show(flow);
    await screen.findByTestId("flow-result");
    await user.selectOptions(screen.getByLabelText("Destination"), "10.1.2.5");
    expect(screen.queryByRole("dialog")).toBeNull();

    const expand = screen.getByTestId("visualization-expand");
    await user.click(expand);
    expect(screen.getByRole("dialog", { name: flow.title })).toBeInTheDocument();
    expect(screen.getByLabelText("Destination")).toHaveValue("10.1.2.5");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(expand).toHaveFocus();
    expect(screen.getByLabelText("Destination")).toHaveValue("10.1.2.5");
  });
});

describe("fallback", () => {
  const unavailable = "แสดงภาพโต้ตอบนี้ไม่ได้";

  it.each([
    ["an unknown type", { ...flow, type: "hologram" }],
    ["a bad config", { ...flow, config: {} }],
  ])("keeps the title and description for %s", async (_, block) => {
    show(block);
    expect(await screen.findByText(unavailable)).toBeInTheDocument();
    expect(screen.getByText(flow.title)).toBeInTheDocument();
    expect(screen.getByText(flow.description)).toBeInTheDocument();
    expect(screen.getByText("ก่อนภาพ")).toBeInTheDocument();
    expect(screen.getByText("หลังภาพ")).toBeInTheDocument();
  });

  it("survives broken JSON", async () => {
    show("{not json");
    expect(await screen.findByText(unavailable)).toBeInTheDocument();
    expect(screen.getByText("ก่อนภาพ")).toBeInTheDocument();
    expect(screen.getByText("หลังภาพ")).toBeInTheDocument();
  });
});

describe("Markdown lesson prop", () => {
  it("leaves a visualization block as code without it", () => {
    const { container } = render(<Markdown>{fence(JSON.stringify(flow))}</Markdown>);
    expect(screen.queryByTestId("visualization")).toBeNull();
    expect(container.querySelector("pre code")).toHaveTextContent("flow-simulator");
  });

  it("leaves other fenced blocks alone with it", () => {
    const { container } = render(<Markdown lesson>{fence("kind: Gateway", "yaml")}</Markdown>);
    expect(screen.queryByTestId("visualization")).toBeNull();
    expect(container.querySelector("pre code")).toHaveTextContent("kind: Gateway");
  });
});
