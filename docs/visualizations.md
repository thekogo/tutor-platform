# Writing a Visualization

A Visualization is an interactive figure inside a Lesson (see [CONTEXT.md](../CONTEXT.md) and [ADR 0006](adr/0006-visualizations-are-typed-components-with-data-in-the-lesson.md)).
Use one where changing something and seeing the effect teaches more than a paragraph or a table would.

## Steps

1. Write `content/<course>/visualizations/<slug>.yaml`.
2. In the Lesson source, put this on a line of its own, at the start of the line:
   ```
   {{visualization: <slug>}}
   ```
3. Check it: `cd frontend && pnpm vitest run content.test`, and `python3 scripts/lesson_load.py <lesson>` to see that the loader reads it too. CI runs both.
4. Load the Lesson. Both loaders replace the marker with the figure:
   - Lessons in git (`content/<course>/lessons/<concept>.md`): `python3 scripts/lesson_load.py <file> --write`
   - Topic JSON files: `scripts/content_load.py`

Production loads run on the homelab: see [adding-a-course-to-production.md](adding-a-course-to-production.md). Copy `scripts/visualizations.py` and the
`visualizations/` folder along with the loader.

## Every file

```yaml
type: flow-simulator        # or annotated-code, option-switcher, calculator
title: "Try it: how a Gateway routes a request"
description: >-             # what it shows, in words
  ...
config: ...                 # depends on the type
```

- The `description` is shown above the figure and is **all that the Tutor Chat and Question Generation see**. Say what can be changed and what it shows, in words that make sense to both.
- Write in the Lesson's language. Buttons such as "ส่ง" and "รีเซ็ต" come with the component.
- Text may contain `` `code` ``; other Markdown is not interpreted.
- Quote text that contains `: `, `, ` inside `{ }`, `#`, `?`, or starts with a backtick.
- The `description` is plain text: no backticks.
- Unknown keys are errors. The full shape is in `frontend/src/components/visualization/schema.ts`.

## `flow-simulator`

The Learner sets inputs and sees the path through a diagram, the result and the steps. Full example: `content/cka/visualizations/gateway-api-routing.yaml`.

| Key | Meaning |
|---|---|
| `inputs` | `select` (`options`), `toggle`, or `range` (`min`, `max`, `step`, `default`, `unit`). The first option or `false` is the default. Consecutive inputs with the same `group` get a heading. |
| `rows` | The nodes, top to bottom. The first node is where every run starts. Keep rows to about five nodes. |
| `edges` | `[from, to]`, or `{from, to, brokenWhen}` to draw it dashed while the condition holds. |
| `rules` | What happens; see below. |
| `cases` | Expected outcomes; see below. |

**Rules are read in order. Every rule that matches adds its `go` (nodes) and `steps` (text), until one gives a `result`.** Shared steps are therefore written once:

```yaml
rules:
  - go: [router]                                  # no `when`: always
  - when: {dest: 10.1.1.5}
    steps: ["Both routes match `{{dest}}`. The /24 wins because it is longer."]
  - when: {dest: 10.1.1.5, link-down: true}
    steps: [{problem: true, text: "The interface is down."}]
    result: {status: Unreachable, tone: error, at: lan, summary: "..."}
  - when: {dest: 10.1.1.5}
    go: [lan]
    result: {status: Delivered, tone: ok, summary: "..."}
```

- `when`: all inputs listed must pass. A value, a list (any of), `{not: value or list}`, or `{min, max}` for a range.
- `result`: `status` (large), `summary`, `tone` (`ok`, `info`, `error`), and `at` for the node to mark as the problem.
- A rule with a `result` ends every run that reaches it. Put the special cases first, or list in `when` exactly which values it is for.
- `split` instead of `result`: weighted outcomes, each with `weight`, `label` and `result`. A weight is a number, `{input: id}`, or `{input: id, outOf: 100}` for what is left of 100. This adds the "send 100" button.
- `{{input-id}}` in a step or summary becomes that input's value.

**Cases** are required. Inputs left out keep their defaults. Expect any of `status`, `reaches` (last node), `at` (problem node) and `split` (percent per label):

```yaml
cases:
  - {with: {dest: 10.1.1.5}, status: Delivered, reaches: lan}
  - {with: {dest: 10.1.1.5, link-down: true}, status: Unreachable, at: lan}
```

Write them from the official documentation, not from your own rules, or they prove nothing. The check also tries every combination of inputs and reports one that gives no result,
a run that leaves the declared edges, and a rule that can never be used.

## `annotated-code`

Code in `tabs`, split into `blocks` with an optional `note` and `highlight`. Copying a tab joins its blocks, and `language: yaml` tabs must parse once joined.
Use `code: |2` with deeper indentation to keep leading spaces. Example: `content/cka/visualizations/gateway-api-manifests.yaml`.

## `option-switcher`

Two or more `options`; picking one swaps its `code`, `diagram` (nodes left to right; the same `group` shares a dashed box) and `points`.
Use it to compare alternatives. Example: `content/cka/visualizations/gateway-class.yaml`.

## `calculator`

The Learner moves inputs and sees numbers, a chart and what they mean. Use it when the lesson is how one quantity depends on another.

```yaml
type: calculator
title: "Try it: paying back a loan"
description: A loan of 1,000 paid back in equal yearly amounts. Change the rate and the years.
config:
  inputs:
    - {id: rate, kind: range, label: Interest rate, min: 1, max: 10, step: 1, default: 5, unit: "%"}
    - {id: years, kind: select, label: Years, options: [{label: 5 years, value: 5}, {label: 10 years, value: 10}]}
  values:
    - {id: r, formula: rate / 100}                       # no label: a hidden step
    - {id: pay, label: Each year, formula: 1000 * r / (1 - (1 + r)^-years), digits: 2, unit: " baht"}
  chart:
    kind: line
    x: {label: Year, min: 0, max: years, whole: true}
    y: {label: Still owed, unit: " baht"}
    series: [{label: Still owed, formula: 1000 * (1 + r)^x - pay * ((1 + r)^x - 1) / r}]
  messages:
    - {when: pay > 200, tone: error, text: "{{pay}} a year is more than a fifth of the loan."}
    - {tone: ok, text: "{{pay}} a year."}
cases:
  - {values: {pay: 230.97}, tone: error}
  - {with: {years: 10}, values: {pay: 129.50}, tone: ok}
```

- `inputs`: `range`, `toggle` (1 when ticked, else 0) or `select` whose options have numeric values. Ids are lowercase with underscores; `x` is the chart's own.
- `values`: computed in order; a formula may use the inputs and the values above it. `digits` rounds what is shown. `none` is the text shown when there is no number, e.g. a break-even that is never reached; without it that is an error.
- **Formulas**: `+ - * / ^`, comparisons, `and`, `or`, `if(test, a, b)`, `min max abs sqrt exp ln floor ceil round mod normcdf`, `sum(i, from, to, term)`, and `root(r, from, to, f)` for where `f` crosses zero (an IRR). `0 / 0` means "no number". Quote a formula that contains a comma inside `{ }`.
- `chart` is optional:
  - `kind: line`: up to 3 `series` in terms of `x`; `marks` (`x` and `y`: a dot; `x` only: a dashed vertical line); `references` (dashed horizontal lines). Set `y.min` and `y.max` so that the scale stays still while the inputs move.
  - `kind: bar`: horizontal `bars` with `to` and optionally `from` (a timeline, a range, a waterfall); `highlight` on a bar is a condition, and `highlight` on the chart is its legend.
- `messages`: the first whose `when` holds is shown. Say what the numbers mean, not what they are. The last one usually has no `when`.
- `cases` are required: `values` as shown (or `none`), and optionally the message's `tone`. Take the numbers from the Lesson's worked example or a textbook.

The check tries the inputs one by one, their extremes and an even spread of combinations, and reports a value or bar without a number, a line that cannot be drawn and a message that is never shown.

## Adding a type

Add its shape to `schema.ts`, its component to `VisualizationBody.tsx`, its checks to `check.ts`, and a section here. Prefer a type that other Courses can use.
For a one-off, name it `custom/<name>`. Deploy the frontend before loading a Lesson that uses it.
