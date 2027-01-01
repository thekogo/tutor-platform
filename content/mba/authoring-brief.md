# Authoring brief: MBA Core (course slug `mba`)

You are the Content Admin author for one Topic of the MBA Core Course. Read [graph.yaml](graph.yaml) first. Its header explains the
goal (the knowledge of an MBA core for a self-study Thai Learner) and the sources. The `# technique:` comment above each Concept is
what that Concept's Lesson and Questions must teach and exercise. Background: [outline.md](outline.md), [research.md](research.md)
(section S3 lists the key concepts and formulas per area). Domain terms: [CONTEXT.md](../../CONTEXT.md).

## Output

Write ONE YAML file per Topic at `content/mba/authored/<NN>-<topic-slug>.yaml` (gitignored, because it contains the answer keys).
`NN` is the Topic's position in graph.yaml (01 foundations … 15 capstone).

```yaml
lessons:
  - concept: <slug>            # one per Concept of the Topic, in graph order
    body_md: |
      ...Lesson Markdown...
questions:
  - c: <primary concept slug>  # one of THIS Topic's Concepts
    also: [<slug>]             # optional, 0-2 other Concepts (any Topic) the Question genuinely tests
    d: 2                       # difficulty 1 | 2 | 3
    f: calculation             # a question_formats id
    q: |
      Stem (Markdown)
    a: The correct choice
    x: [Distractor 1, Distractor 2, Distractor 3]
    why: |
      Explanation. Never name a choice by its letter (the compiler shuffles them); refer to choices by content.
```

Check your file before you hand it in:

```bash
python3 scripts/content_compile.py content/mba/authored/<NN>-<topic>.yaml       # writes the .json next to it
COURSE=mba LABELS=ABCD python3 scripts/content_load.py content/mba/authored/<NN>-<topic>.json   # must print 0 errors, 0 warnings
python3 scripts/content_length_bias.py content/mba/authored/<NN>-<topic>.json  # must exit 0: no Concept flagged, no Question listed
python3 content/mba/check_mix.py content/mba/authored/<NN>-<topic>.yaml        # must exit 0: format and difficulty mix per Concept
```

`content_length_bias.py` flags a Concept where the correct answer is the longest choice in more than 34% of Questions, and every
Question whose correct answer is more than 1.5x the mean distractor length. Fix by shortening the correct answer or giving the
distractors the same level of detail and qualification. Do not just pad distractors with filler words.

YAML pitfalls: always use `|` block scalars for `q`, `why` and `body_md`. Put a choice in double quotes if it starts with a quote,
`[`, `{`, `*`, `&`, `!`, `%`, `@` or `-`, or contains `: ` or ` #`.

## Language

- Lessons, stems, choices and Explanations in **Thai**, with business terms kept in **English** the way Thai MBA students say them
  (NPV, WACC, break-even, positioning, bottleneck, BATNA). On first use in a Lesson give the Thai gloss where one is common:
  มูลค่าปัจจุบันสุทธิ (NPV), จุดคุ้มทุน (break-even point).
- Formulas in plain text or inline code: `NPV = Σ CF_t / (1+r)^t − I0`. No LaTeX.
- Money in baht (บาท, ล้านบาท). Use Thai context where natural: TFRS, SET/ก.ล.ต., ธปท./กนง., PDPA, ASEAN markets, Thai family firms.
- Companies in scenarios are **fictional** (บริษัท สยามฟู้ดส์ จำกัด, ร้านกาแฟ "ดอยดี"). Real companies only for well-known public facts.
- Natural, clear Thai, like a good Thai lecturer. No machine-translation phrasing.

## Lessons (one per Concept, 600-1000 words of Thai)

Headings, in this order (exact text):

1. `## แนวคิดหลัก`: the idea from first principles, the definitions and formulas a manager must know cold. Explain *why* each
   rule exists (the business problem it solves) and do not just list rules. Where the technique note covers several items, give
   each enough space to be used, not just named.
2. `## ตัวอย่าง`: one worked example with real numbers (a calculation step by step, a small table, or a short business situation
   with the analysis). Arithmetic must be correct: compute it twice.
3. `## ใช้เมื่อไหร่และข้อจำกัด`: when the tool or framework helps, its assumptions, and when it misleads.
4. `## ข้อผิดพลาดที่พบบ่อย`: 3-5 bullets.
5. `## ในงานจริง`: how a manager uses it at work: one concrete decision it changes (see "What an MBA measures" below), which
   questions to ask, and a one-line takeaway in bold.

Capstone case Concepts (Topic `capstone`) give a fictional Thai company's situation with numbers in `## ตัวอย่าง` and walk through the
analysis across functions. They tie back to the Concepts named in their prerequisites.

## Formats (the `f` field)

- `concept-check`: a definition, assumption or property ("ข้อใดกล่าวถูกต้องเกี่ยวกับ WACC").
- `calculation`: give every input in the stem. Ask for one number or a decision that follows from it. Distractors are the results of
  real mistakes (forgot tax, used book instead of market weights, added a sunk cost, wrong sign, period mismatch), and are far
  enough apart that rounding never decides. Show the arithmetic in the Explanation.
- `framework-application`: a short situation; which framework, force, quadrant or element applies, or what the framework concludes.
- `data-interpretation`: a small table, statement excerpt or regression output in the stem; which conclusion is correct.
- `case-decision`: a short business case with constraints; the best decision or next step. Exactly one choice is best given the
  stated facts.

Every Question stands alone. Do not refer to other Questions or to the Lesson.

## What an MBA measures

An MBA trains a manager, not a specialist. A Learner who finishes should be able to *use* each tool to decide, not only define it or
run the formula. Every Concept therefore needs Questions at three levels:

1. **Know**: the definition, formula or rule (concept-check, d1).
2. **Compute and read**: get the number right and say what it means (calculation, data-interpretation).
3. **Decide**: use the number or framework to choose between real options under the facts given (case-decision,
   framework-application). This is the level MBA programs grade most, and the one most often missing.

What "decide" means per area (use these as the situations for case-decision and framework-application):

| Area | The manager's decisions to test |
|---|---|
| Statistics | trust or reject a result; sample size and test design; correlation vs. causation before acting; value of more information |
| Economics | price and output; respond to a competitor's move; read how a policy, rate or baht move hits the business |
| Financial accounting | judge a company from its statements as a lender, investor, acquirer, supplier or competitor; spot red flags; see how an accounting choice changes ratios, covenants and bonuses |
| Managerial accounting | accept/reject, make/buy, drop/keep, price a special order, set budgets and incentives that do not backfire |
| Finance | accept a project, choose financing and payout, value a firm or offer, manage cash for growth |
| Marketing | which segment, what positioning, what price, which channel, how much to spend on a customer |
| Operations | where to add capacity, how much stock, how to cut waiting time, how to make the supply chain resilient |
| OB, leadership, HR | diagnose why people do not perform, how to lead a team or a change, how to design incentives and structure |
| Negotiation, decisions | walk away or accept, first offer, which trade-offs to make, which bias is distorting a decision |
| Strategy, innovation | where to compete, how to win, whether to enter, integrate, acquire, partner, or respond to disruption |
| Ethics, ESG, law | what to do in a dilemma, how governance should check management, when a legal risk changes the plan |

## Per Concept (12 Questions)

- Difficulty mix: 4 x 1, 5 x 2, 3 x 3.
  - 1: recall or recognition of one idea.
  - 2: apply the idea to a short scenario, or a one-step calculation.
  - 3: at least two reasoning steps: compute and then decide, combine two facts or Concepts, or weigh a trade-off where two choices
    are attractive. A single-step calculation is never d3, however large the numbers. Still exactly one defensible answer.
- Format mix per Concept: at most 3 `concept-check`; at least 3 `case-decision` or `framework-application`, of which at least 2
  are `case-decision`. Quantitative Concepts (statistics, economics, accounting, finance, operations, unit economics) also need at
  least 4 `calculation`. Use at least 3 different formats. Every d3 Question is `calculation`, `data-interpretation` or
  `case-decision`, never `concept-check`.
- Exactly ONE defensibly correct answer. "ขึ้นอยู่กับสถานการณ์" is never a choice. The stem states enough facts to decide.
- Distractors are real misconceptions: the right tool for a different situation, a fix that treats the symptom, a common calculation
  error, a framework element confused with a neighbour. Do not use "ถูกทุกข้อ / ไม่มีข้อใดถูก".
- **No strawmen in `case-decision`.** At least two distractors must be options a competent manager could seriously propose, and
  each must be wrong because of a specific fact in the stem: it fixes a symptom while the stem shows the cause, it ignores a stated
  constraint, it uses the wrong number, or it is right in general but not here. Extreme or silly options ("fire the manager",
  "ignore it") may be at most one distractor. The correct answer must not be identifiable as "the balanced, careful one". Sometimes
  the decisive, unpopular option is correct.
- **No length or wording cues.** Write all choices at the same level of detail and qualification. The correct answer is at most
  1.5x the mean distractor length (the checker enforces this). Do not give only the correct answer a "because…" clause or a
  "first…, then…" sequence.
- Where a Question genuinely uses another Concept (for example ratios inside a lending decision), list it in `also`.
- Original content only. Do not copy from textbooks, school pages or exam-prep sites.

## Explanation

2-5 sentences in Thai. Say why the right answer is right and why the most tempting distractor is wrong. For `calculation`, show the
arithmetic. The compiler adds `Answer: X.` in front.
