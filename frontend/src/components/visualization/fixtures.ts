/** Authored Visualizations for the tests, in a domain unlike the CKA content. */
import type { z } from "zod";
import type { calcCaseSchema, flowCaseSchema, visualizationSchema } from "./schema";

type Authored<T extends string> = Extract<z.input<typeof visualizationSchema>, { type: T }>;

/** Longest-prefix match on a CCNA-style router. */
export const routing: Authored<"flow-simulator"> & { cases: z.input<typeof flowCaseSchema>[] } = {
  type: "flow-simulator",
  title: "Which way does the router send it?",
  description: "A router picks the longest matching prefix, else the default route shared between two ISPs.",
  config: {
    inputs: [
      { id: "dest", kind: "select", label: "Destination", options: ["10.1.1.5", "10.1.2.5", "192.0.2.9"] },
      { id: "weight", kind: "range", label: "Share to ISP B", min: 0, max: 100, step: 50, default: 50, unit: "%" },
      { id: "link-down", kind: "toggle", group: "Break it", label: "The LAN link is down" },
    ],
    rows: [
      [{ id: "pc", label: "PC" }],
      [{ id: "router", label: "R1", note: "router" }],
      [
        { id: "isp-a", label: "ISP A" },
        { id: "isp-b", label: "ISP B" },
        { id: "lan", label: "LAN", note: "10.1.1.0/24" },
        { id: "branch", label: "Branch", note: "10.1.2.0/24" },
      ],
    ],
    edges: [
      ["pc", "router"],
      ["router", "isp-a"],
      ["router", "isp-b"],
      { from: "router", to: "lan", brokenWhen: { "link-down": true } },
      ["router", "branch"],
    ],
    rules: [
      { go: ["router"], steps: ["The packet for `{{dest}}` reaches R1."] },
      { when: { dest: "10.1.1.5" }, steps: ["Both 10.0.0.0/8 and 10.1.1.0/24 match; the longer /24 wins."] },
      {
        when: { dest: "10.1.1.5", "link-down": true },
        go: ["lan"],
        steps: [{ text: "The interface to the LAN is down.", problem: true }],
        result: { status: "Link down", tone: "error", at: "lan", summary: "`{{dest}}` cannot be delivered." },
      },
      {
        when: { dest: "10.1.1.5" },
        go: ["lan"],
        result: { status: "Delivered", tone: "ok", summary: "`{{dest}}` is delivered on the LAN." },
      },
      {
        when: { dest: "10.1.2.5" },
        go: ["branch"],
        steps: ["10.1.2.0/24 is the longest match."],
        result: { status: "Branch", tone: "ok", summary: "`{{dest}}` goes to the branch office." },
      },
      {
        steps: ["Only the default route 0.0.0.0/0 matches."],
        split: [
          {
            weight: { input: "weight", outOf: 100 },
            label: "ISP A",
            go: ["isp-a"],
            result: { status: "Via ISP A", tone: "info", summary: "`{{dest}}` leaves through ISP A." },
          },
          {
            weight: { input: "weight" },
            label: "ISP B",
            go: ["isp-b"],
            steps: ["ISP B takes {{weight}}% of the flows."],
            result: { status: "Via ISP B", tone: "info", summary: "`{{dest}}` leaves through ISP B." },
          },
        ],
      },
    ],
  },
  cases: [
    { status: "Delivered", reaches: "lan" },
    { with: { "link-down": true }, status: "Link down", at: "lan" },
    { with: { dest: "10.1.2.5" }, status: "Branch", reaches: "branch" },
    { with: { dest: "192.0.2.9" }, split: { "ISP A": 50, "ISP B": 50 } },
    { with: { dest: "192.0.2.9", weight: 0 }, reaches: "isp-a", split: { "ISP A": 100 } },
    { with: { dest: "192.0.2.9", weight: 100 }, reaches: "isp-b", split: { "ISP B": 100 } },
  ],
};

export const code: Authored<"annotated-code"> = {
  type: "annotated-code",
  title: "Static routes",
  description: "Two ways to write a route on a router.",
  config: {
    tabs: [
      {
        label: "static",
        language: "text",
        blocks: [
          { code: "configure terminal\n" },
          { code: "ip route 10.1.2.0 255.255.255.0 10.0.0.2", note: "`10.0.0.2` is the next hop.", highlight: true },
        ],
      },
      { label: "default", language: "text", blocks: [{ code: "ip route 0.0.0.0 0.0.0.0 203.0.113.1", note: "Matches anything." }] },
    ],
  },
};

export const options: Authored<"option-switcher"> = {
  type: "option-switcher",
  title: "Routing protocols",
  description: "Compare a static route with OSPF.",
  config: {
    options: [
      {
        id: "static",
        label: "Static",
        code: "ip route 10.1.2.0 255.255.255.0 10.0.0.2",
        diagram: [{ label: "R1" }, { label: "R2", highlight: true }],
        points: [{ label: "Upkeep", text: "Every route is typed by hand." }],
      },
      {
        id: "ospf",
        label: "OSPF",
        code: "router ospf 1",
        diagram: [
          { label: "R1", group: "Area 0" },
          { label: "R2", group: "Area 0" },
          { label: "R3", note: "`ABR`" },
        ],
        points: [{ label: "Upkeep", text: "Neighbours share routes." }],
      },
    ],
  },
};

/** A loan paid back in equal yearly amounts. */
export const loan: Authored<"calculator"> & { cases: z.input<typeof calcCaseSchema>[] } = {
  type: "calculator",
  title: "Paying back a loan",
  description: "A loan of 1,000 paid back in equal yearly amounts; change the interest rate and the years.",
  config: {
    inputs: [
      { id: "rate", kind: "range", label: "Interest rate", min: 1, max: 10, step: 1, default: 5, unit: "%" },
      { id: "years", kind: "select", label: "Years", options: [{ label: "5 years", value: 5 }, { label: "10 years", value: 10 }] },
    ],
    values: [
      { id: "r", formula: "rate / 100" },
      { id: "pay", label: "Each year", formula: "1000 * r / (1 - (1 + r)^-years)", digits: 2, unit: " baht" },
      { id: "total", label: "In total", formula: "pay * years", unit: " baht" },
      { id: "doubled", label: "Costs double at", formula: "if(total >= 2000, rate, 0 / 0)", none: "never", unit: "%" },
    ],
    chart: {
      kind: "line",
      x: { label: "Year", min: 0, max: "years", whole: true },
      y: { label: "Amount", unit: " baht" },
      series: [
        { label: "Still owed", formula: "1000 * (1 + r)^x - pay * ((1 + r)^x - 1) / r" },
        { label: "Paid so far", formula: "pay * x" },
      ],
      marks: [{ x: "years / 2", label: "Halfway" }],
      references: [{ at: 1000, label: "Borrowed" }],
    },
    messages: [
      { when: "total > 1500", tone: "error", text: "The interest is {{total}} less 1,000: more than half the loan." },
      { tone: "info", text: "You pay {{pay}} every year at {{rate}}." },
    ],
  },
  cases: [
    { values: { pay: 230.97, total: 1155, doubled: "none" }, tone: "info" },
    { with: { rate: 10, years: 10 }, values: { pay: 162.75, total: 1627 }, tone: "error" },
  ],
};

/** Hosts asked for against what a subnet holds. */
export const subnets: Authored<"calculator"> & { cases: z.input<typeof calcCaseSchema>[] } = {
  type: "calculator",
  title: "Does the subnet hold them?",
  description: "Two departments share a prefix length; a department with more hosts than addresses is marked.",
  config: {
    inputs: [
      { id: "prefix", kind: "range", label: "Prefix length", min: 24, max: 28, step: 1, default: 26 },
      { id: "growth", kind: "toggle", label: "Sales doubles" },
    ],
    values: [
      { id: "room", label: "Usable addresses", formula: "2^(32 - prefix) - 2" },
      { id: "sales", label: "Sales", formula: "if(growth, 80, 40)" },
    ],
    chart: {
      kind: "bar",
      label: "Hosts",
      bars: [
        { label: "Sales", to: "sales", highlight: "sales > room" },
        { label: "Support", to: 20, highlight: "20 > room" },
      ],
      highlight: "Does not fit",
      references: [{ at: "room", label: "Usable" }],
    },
    messages: [
      { when: "sales > room", tone: "error", text: "A /{{prefix}} has {{room}} addresses, sales needs {{sales}}." },
      { tone: "ok", text: "Everyone fits." },
    ],
  },
  cases: [
    { values: { room: 62, sales: 40 }, tone: "ok" },
    { with: { growth: true }, values: { sales: 80 }, tone: "error" },
  ],
};

export const passage = {
  type: "annotated-passage",
  title: "Evidence and conclusion",
  description: "A short argument with its parts.",
  config: {
    roles: [
      { id: "why", label: "Reason" },
      { id: "con", label: "Conclusion" },
    ],
    verdicts: { yes: "Follows", no: "Does not follow" },
    passages: [
      {
        label: "Example 1",
        parts: [
          { id: "a", text: "Rent went up ", role: "why", note: "Comes first." },
          { text: "so " },
          { id: "b", text: "the shop moved.", role: "con" },
        ],
        question: "Does it follow?",
        statements: [
          { text: "Rent is why it moved", verdict: "yes", because: "See so.", from: ["a", "b"] },
          { text: "The shop closed", verdict: "no", because: "It moved." },
        ],
      },
    ],
  },
};
