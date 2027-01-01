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

// ── The block ───────────────────────────────────────────────────────────

const meta = { title: text, /** What it shows, in words: the fallback, the screen-reader text and what the AI sees. */ description: text };

export const visualizationSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("flow-simulator"), ...meta, config: flowConfig }),
  z.strictObject({ type: z.literal("annotated-code"), ...meta, config: codeConfig }),
  z.strictObject({ type: z.literal("option-switcher"), ...meta, config: optionConfig }),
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
