/**
 * The shape of a Visualization: an interactive figure inside a Lesson (ADR 0006).
 *
 * A Lesson carries it as JSON in a fenced ```visualization block. Authors write
 * YAML in content/<course>/visualizations/, which adds `cases` (expected
 * outcomes, checked in CI and never shipped). Keep docs/visualizations.md in step.
 *
 * Objects are strict: a misspelt key is an error, not silently ignored.
 */
import { z } from "zod";
import { parseFormula, RESERVED } from "./expr";

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "use lowercase letters, digits and hyphens");
const text = z.string().trim().min(1);
const scalar = z.union([z.string(), z.number(), z.boolean()]);

// ── Flow Simulator ──────────────────────────────────────────────────────

const inputBase = { id, label: text, /** Heading shared by consecutive inputs, e.g. "Break it". */ group: text.optional() };

const flowInput = z.discriminatedUnion("kind", [
  z.strictObject({ ...inputBase, kind: z.literal("select"), options: z.array(z.string()).min(2), default: z.string().optional() }),
  z.strictObject({ ...inputBase, kind: z.literal("toggle"), default: z.boolean().optional() }),
  z.strictObject({
    ...inputBase,
    kind: z.literal("range"),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    default: z.number(),
    unit: z.string().optional(),
  }),
]);

/** One input's test: equals, is any of, is not (any of), or lies in a range. */
const condition = z.union([
  scalar,
  z.array(scalar).min(1),
  z.strictObject({ not: z.union([scalar, z.array(scalar).min(1)]) }),
  z.strictObject({ min: z.number().optional(), max: z.number().optional() }),
]);
/** All listed inputs must pass. */
const when = z.record(z.string(), condition);

const step = z.union([text, z.strictObject({ text, problem: z.literal(true) })]);

const result = z.strictObject({
  status: z.union([z.string(), z.number()]).transform(String),
  summary: text,
  tone: z.enum(["ok", "info", "error"]),
  /** The node where it went wrong, marked on the diagram. */
  at: id.optional(),
});

/** A fixed weight, or one that follows a range input (`outOf`: what the input leaves of that number). */
const weight = z.union([z.number().min(0), z.strictObject({ input: id, outOf: z.number().optional() })]);

const effect = { go: z.array(id).optional(), steps: z.array(step).optional(), result: result.optional() };

const outcome = z.strictObject({ weight, label: text, ...effect, result });

const flowRule = z.strictObject({ when: when.optional(), ...effect, split: z.array(outcome).min(2).optional() });

const flowConfig = z.strictObject({
  inputs: z.array(flowInput).min(1),
  /** The diagram, top to bottom; the first node of the first row is where every run starts. */
  rows: z.array(z.array(z.strictObject({ id, label: text, note: text.optional() })).min(1)).min(2),
  edges: z.array(
    z.union([z.tuple([id, id]), z.strictObject({ from: id, to: id, /** Drawn dashed while this holds. */ brokenWhen: when })]),
  ),
  /** Read in order. Every matching rule adds to the run until one gives a result. */
  rules: z.array(flowRule).min(1),
});

// ── Annotated Code ──────────────────────────────────────────────────────

const codeConfig = z.strictObject({
  tabs: z
    .array(
      z.strictObject({
        label: text,
        language: text,
        blocks: z.array(z.strictObject({ code: z.string().min(1), note: text.optional(), highlight: z.boolean().optional() })).min(1),
      }),
    )
    .min(1),
});

// ── Option Switcher ─────────────────────────────────────────────────────

const optionConfig = z.strictObject({
  options: z
    .array(
      z.strictObject({
        id,
        label: text,
        code: z.string().optional(),
        /** Left to right. Consecutive nodes with the same `group` share a box. */
        diagram: z
          .array(z.strictObject({ label: text, note: text.optional(), highlight: z.boolean().optional(), group: text.optional() }))
          .optional(),
        points: z.array(z.strictObject({ label: text, text })).optional(),
      }),
    )
    .min(2),
});

// ── Calculator ──────────────────────────────────────────────────────────

/** Used as a name in formulas, so no hyphens. `x` is the chart's own. */
const name = z
  .string()
  .regex(/^[a-z][a-z0-9_]*$/, "use lowercase letters, digits and underscores")
  .refine((n) => n !== "x" && !RESERVED.has(n), "is a reserved name");

/** See expr.ts. A plain number is a formula too. */
const formula = z.union([z.string(), z.number()]).transform((v, ctx) => {
  const source = typeof v === "number" ? (v < 0 ? `-${-v}` : `${v}`) : v;
  try {
    parseFormula(source);
  } catch (e) {
    ctx.addIssue({ code: "custom", message: `formula "${source}": ${(e as Error).message}` });
  }
  return source;
});

const calcBase = { id: name, label: text, group: text.optional() };

const calcInput = z.discriminatedUnion("kind", [
  z.strictObject({
    ...calcBase,
    kind: z.literal("range"),
    min: z.number(),
    max: z.number(),
    step: z.number().positive(),
    default: z.number(),
    unit: z.string().optional(),
  }),
  /** 1 when ticked, else 0. */
  z.strictObject({ ...calcBase, kind: z.literal("toggle"), default: z.boolean().optional() }),
  z.strictObject({
    ...calcBase,
    kind: z.literal("select"),
    options: z.array(z.strictObject({ label: text, value: z.number() })).min(2),
    default: z.number().optional(),
  }),
]);

const calcValue = z.strictObject({
  id: name,
  formula,
  /** Without a label it is a hidden step for later formulas. */
  label: text.optional(),
  unit: z.string().optional(),
  digits: z.number().int().min(0).max(6).default(0),
  /** Shown when the formula has no number, e.g. a break-even that is never reached. */
  none: text.optional(),
});

const axis = { label: text, unit: z.string().optional(), digits: z.number().int().min(0).max(6).default(0) };
/** A named limit or target, drawn dashed across the chart. */
const reference = z.strictObject({ at: formula, label: text });

const lineChart = z.strictObject({
  kind: z.literal("line"),
  x: z.strictObject({ ...axis, min: formula, max: formula, /** Only whole positions, e.g. years. */ whole: z.boolean().optional() }),
  /** Fix `min` and `max` to keep the scale still while inputs change. */
  y: z.strictObject({ ...axis, min: z.number().optional(), max: z.number().optional() }),
  series: z.array(z.strictObject({ label: text, /** In terms of `x`. */ formula })).min(1).max(3),
  /** With `y` a dot, without it a dashed vertical line. Left out while it has no number or is off the chart. */
  marks: z.array(z.strictObject({ x: formula, y: formula.optional(), label: text })).optional(),
  references: z.array(reference).optional(),
});

const barChart = z.strictObject({
  kind: z.literal("bar"),
  ...axis,
  /** `from` starts the bar elsewhere than 0: a timeline or a range. */
  bars: z.array(z.strictObject({ label: text, from: formula.optional(), to: formula, highlight: formula.optional() })).min(2),
  /** What a highlighted bar means; for the legend. */
  highlight: text.optional(),
  references: z.array(reference).optional(),
  min: z.number().optional(),
  max: z.number().optional(),
});

/** A named point of the figure, or a position of its own. */
const spot = z.union([z.string(), z.tuple([formula, formula])]);
const tone = z.union([z.literal(1), z.literal(2), z.literal(3)]);
/** `when`: drawn only while this holds. `tone`: a series colour; without one it is neutral. */
const shapeBase = { when: formula.optional(), tone: tone.optional() };
const SIDES = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;
/** Where a label goes; without it, away from the middle of the figure. */
const side = z.enum(SIDES).optional();

const shape = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("polygon"), ...shapeBase, at: z.array(spot).min(3), fill: z.boolean().optional(), dashed: z.boolean().optional(), label: text.optional() }),
  /** May leave the window, where it is cut off: a line on a coordinate plane. */
  z.strictObject({ kind: z.literal("line"), ...shapeBase, at: z.array(spot).min(2), dashed: z.boolean().optional(), arrow: z.boolean().optional(), label: text.optional(), side }),
  z.strictObject({ kind: z.literal("circle"), ...shapeBase, at: spot, r: formula, fill: z.boolean().optional(), dashed: z.boolean().optional() }),
  /** Counter-clockwise from `from` to `to`, in degrees from the x axis. */
  z.strictObject({ kind: z.literal("sector"), ...shapeBase, at: spot, r: formula, from: formula, to: formula, label: text.optional() }),
  /** The angle at the middle one of three points; a right angle gets a square. */
  z.strictObject({ kind: z.literal("angle"), ...shapeBase, at: z.tuple([spot, spot, spot]), label: text.optional() }),
  z.strictObject({ kind: z.literal("dot"), ...shapeBase, at: spot, label: text.optional(), side }),
  z.strictObject({ kind: z.literal("text"), ...shapeBase, at: spot, text, strong: z.boolean().optional() }),
]);

/** A drawing to scale: geometry, a coordinate plane, a Venn diagram, things that move. */
const figureChart = z.strictObject({
  kind: z.literal("figure"),
  label: text,
  /** The window, in the figure's own units; the same scale both ways. */
  x: z.tuple([z.number(), z.number()]),
  y: z.tuple([z.number(), z.number()]),
  /** Draws the coordinate axes and a grid. */
  axes: z.boolean().optional(),
  points: z.record(z.string().regex(/^[A-Za-z][A-Za-z0-9_']*$/, "use letters and digits"), z.tuple([formula, formula])).default({}),
  /** In drawing order: later ones cover earlier ones. Labels may contain {{id}}. */
  shapes: z.array(shape).min(1),
});

const calcMessage = z.strictObject({ when: formula.optional(), tone: z.enum(["ok", "info", "error"]), text });

const calcConfig = z.strictObject({
  inputs: z.array(calcInput).min(1),
  /** In order: a formula may use the inputs and the values above it. */
  values: z.array(calcValue).min(1),
  chart: z.discriminatedUnion("kind", [lineChart, barChart, figureChart]).optional(),
  /** What the numbers mean. The first one whose `when` holds is shown. */
  messages: z.array(calcMessage).min(1),
});

// ── Annotated Passage ───────────────────────────────────────────────────

const passageConfig = z.strictObject({
  /** What a part of the text can be, e.g. a reason or a conclusion. */
  roles: z.array(z.strictObject({ id, label: text })).min(1).max(4),
  /** Names for the two verdicts on a statement. */
  verdicts: z.strictObject({ yes: text, no: text }).optional(),
  passages: z
    .array(
      z.strictObject({
        label: text,
        /** In reading order; joined with nothing between them, so write the spaces. */
        parts: z.array(z.strictObject({ id: id.optional(), text: z.string().min(1), role: id.optional(), note: text.optional() })).min(1),
        /** Claims about the text to judge; `from` names the parts that decide it. */
        question: text.optional(),
        statements: z.array(z.strictObject({ text, verdict: z.enum(["yes", "no"]), because: text, from: z.array(id).optional() })).optional(),
      }),
    )
    .min(1),
});

// ── The block ───────────────────────────────────────────────────────────

const meta = { title: text, /** What it shows, in words: the fallback, the screen-reader text and what the AI sees. */ description: text };

export const visualizationSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("flow-simulator"), ...meta, config: flowConfig }),
  z.strictObject({ type: z.literal("annotated-code"), ...meta, config: codeConfig }),
  z.strictObject({ type: z.literal("option-switcher"), ...meta, config: optionConfig }),
  z.strictObject({ type: z.literal("calculator"), ...meta, config: calcConfig }),
  z.strictObject({ type: z.literal("annotated-passage"), ...meta, config: passageConfig }),
]);

/** An expected outcome, authored beside a Flow Simulator. Omitted inputs keep their defaults. */
export const flowCaseSchema = z.strictObject({
  with: z.record(z.string(), scalar).default({}),
  status: z.union([z.string(), z.number()]).transform(String).optional(),
  /** The last node reached. */
  reaches: id.optional(),
  /** The node marked as the problem. */
  at: id.optional(),
  /** Outcome label → percent, for a weighted split. */
  split: z.record(z.string(), z.number()).optional(),
});

/** Expected numbers, authored beside a Calculator. Omitted inputs keep their defaults. */
export const calcCaseSchema = z.strictObject({
  with: z.record(z.string(), z.union([z.number(), z.boolean()]).transform(Number)).default({}),
  /** Value id → number as shown (rounded to its digits), or "none". */
  values: z.record(z.string(), z.union([z.number(), z.literal("none")])),
  tone: calcMessage.shape.tone.optional(),
});

export type Visualization = z.infer<typeof visualizationSchema>;
export type FlowConfig = z.infer<typeof flowConfig>;
export type FlowInput = z.infer<typeof flowInput>;
export type FlowResult = z.infer<typeof result>;
export type FlowCase = z.infer<typeof flowCaseSchema>;
export type When = z.infer<typeof when>;
export type Condition = z.infer<typeof condition>;
export type Weight = z.infer<typeof weight>;
export type Step = z.infer<typeof step>;
export type CodeConfig = z.infer<typeof codeConfig>;
export type OptionConfig = z.infer<typeof optionConfig>;
export type Scalar = z.infer<typeof scalar>;
export type CalcConfig = z.infer<typeof calcConfig>;
export type CalcInput = z.infer<typeof calcInput>;
export type CalcMessage = z.infer<typeof calcMessage>;
export type CalcCase = z.infer<typeof calcCaseSchema>;
export type LineChart = z.infer<typeof lineChart>;
export type BarChart = z.infer<typeof barChart>;
export type FigureChart = z.infer<typeof figureChart>;
export type Shape = z.infer<typeof shape>;
export type Spot = z.infer<typeof spot>;
export type Side = (typeof SIDES)[number];
export type PassageConfig = z.infer<typeof passageConfig>;
