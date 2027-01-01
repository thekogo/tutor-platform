# Visualizations are typed components, with their data in the Lesson

Some Concepts are easier to grasp by changing something and watching what happens: how a Gateway routes a request, which route a router picks. We added Visualizations: interactive figures inside a Lesson. The figure is one of a few **generic React components** (Flow Simulator, Annotated Code, Option Switcher, Calculator, Annotated Passage), and the Lesson supplies its **data** as JSON in a fenced ` ```visualization ` block. A new figure of an existing type is content: it needs no code change or deploy, in any Course.

We rejected **self-contained HTML in a sandboxed iframe**. It can express anything, but every figure would be its own small program, with its own look, accessibility and bugs, and nothing could check that it teaches the right thing. We also rejected **one React component per Concept**, which needs a deploy for every figure and makes reuse across Courses an accident.

Consequences:
- **Rules are data, so they can be checked.** Authors write YAML in `content/<course>/visualizations/` with expected cases beside it. CI runs them through the same TypeScript engine as the browser, tries every combination of inputs, and fails on a gap, a dead rule or a wrong expectation. An agent that calls `upsert_lesson` directly skips this; the server only checks that the block is well formed.
- **Formulas are data too.** The Calculator needs arithmetic, so it has a small parser of its own (`expr.ts`). Text from a Lesson is never run as JavaScript.
- **No new storage.** The block is part of the Lesson body: no migration, API field or MCP tool. The cost is that a figure used in two Lessons is stored twice, and both must be loaded again after a change.
- **Deploy order matters.** A Lesson that uses a *new type* must be loaded after the frontend that knows it. Until then the Learner sees the title, the description and a note.
- **The AI sees the description only.** The config is long and would push the real Lesson text out of the prompt.
- **Limited by design.** What the types cannot express needs a new type, or a `custom/<name>` type backed by a one-off component. That escape hatch is not built yet; add it to `schema.ts` and `VisualizationBody.tsx` when a Concept first needs it.
- **Never graded.** Playing with a figure is not evidence of command, so nothing is recorded and Mastery stays derived from Answers (ADR 0002).
