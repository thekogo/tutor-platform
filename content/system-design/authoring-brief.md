# Authoring brief: System Design (course slug `system-design`)

You are the Content Admin author for one Topic of the System Design Course. Read
[graph.yaml](graph.yaml) first. Its header explains the goal (design real systems and pass a system design interview) and
the sources. The `# technique:` comment above each Concept is what that Concept's Lesson and Questions must teach and
exercise. Domain terms: [CONTEXT.md](../../CONTEXT.md).

## Output

Write ONE YAML file per Topic at `content/system-design/authored/<NN>-<topic-slug>.yaml` (gitignored, because it contains
the answer keys). Compile it to the loader's JSON with `scripts/content_compile.py`, which places the correct answer at a
balanced, shuffled position:

```yaml
lessons:
  - concept: <slug>            # one per Concept of the Topic
    body_md: |
      ...Lesson Markdown...
questions:
  - c: <primary concept slug>  # one of THIS Topic's Concepts
    also: [<slug>]             # optional, 0-2 other Concepts the Question genuinely tests
    d: 2                       # difficulty 1 | 2 | 3
    f: tradeoff-choice         # a question_formats id
    q: |
      Stem (Markdown)
    a: The correct choice
    x: [Distractor 1, Distractor 2, Distractor 3]
    why: |
      Explanation. Never name a choice by its letter (the compiler shuffles them); refer to choices by content.
```

```bash
python3 scripts/content_compile.py content/system-design/authored/*.yaml
COURSE=system-design LABELS=ABCD python3 scripts/content_load.py content/system-design/authored/*.json
```

## Language

Everything in **English**: Topic and Concept names, Lessons, stems, choices and Explanations.

## Lessons (one per Concept, 500-900 words)

Headings, in this order:

1. `## Key ideas`: the mechanism from first principles, with the numbers that matter.
2. `## Example`: one worked example (a small design, a calculation, a sequence of events or a table).
3. `## Tradeoffs`: when to use it and when not, and what it costs.
4. `## Common mistakes`: 3-5 bullets.
5. `## In an interview`: how to bring it up, what an interviewer probes, and a one-line summary to say out loud.

Design-walkthrough Concepts (Topics `service-designs`, `product-designs`, `media-ops-designs`) follow the interview flow inside
`## Key ideas`: requirements, estimates, API, data model, high-level design, deep dives. Their `## Example` is the
back-of-the-envelope calculation. Case-study Concepts give the company's context, what they built and why, what went wrong, and
the transferable lesson. Facts about the company must come from its own public write-up (see the graph header). Do not invent
numbers. If unsure, leave the number out.

## Formats (the `f` field)

- `concept-check`: what a mechanism does, guarantees or costs ("Which statement about Bloom filters is true?").
- `tradeoff-choice`: a short scenario with requirements, and the best option for them. Most Questions should be this format.
- `estimation`: back-of-the-envelope numbers. Give every input in the stem. Choices are an order of magnitude or a factor of 2-3
  apart, so rounding never decides the answer. Show the arithmetic in the Explanation.
- `failure-scenario`: a sequence of events or symptoms. Ask what goes wrong, the root cause, or the fix.
- `design-step`: inside a design, ask for the right next component, data model, API or deep dive.

Every Question stands alone. Do not refer to other Questions or to the Lesson.

## Per Concept (12 Questions)

- Difficulty mix: 4 x 1, 5 x 2, 3 x 3.
  - 1: recall or recognition of one idea.
  - 2: apply the idea to a short scenario.
  - 3: two-step reasoning, or a subtle tradeoff between plausible options. Still exactly one defensible answer.
- Use at least 3 different formats per Concept. Include `estimation` wherever numbers are natural.
- Exactly ONE defensibly correct answer. "It depends" is never a choice. The stem states enough requirements to decide.
- Distractors are real misconceptions: the right tool for a different requirement, a fix that treats the symptom, a guarantee the
  mechanism does not give, or an off-by-10x estimate. Do not use "all/none of the above", and keep choices of similar length.
- Original content only. Do not copy from the reference course, books or interview-prep sites. Products may be named where the
  fact is standard (Redis, Kafka, PostgreSQL, S3, etcd), but fictional companies are used in scenarios.

## Explanation

2-5 sentences. Say why the right answer is right and why the most tempting distractor is wrong. The compiler adds
`Answer: X.` in front.
