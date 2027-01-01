# MBA Core course: outline and study plan

The graph source is [graph.yaml](graph.yaml) (15 Topics, 85 Concepts). The rendered map is [graph.md](graph.md). The research behind
it is [research.md](research.md).

## Goal and format

There is no certifying exam. The Course covers the knowledge in an MBA core (the first year of a two-year MBA, or the required courses
of a Thai MBA) for a self-study Learner. When they finish, Learners can read the three financial statements, value a project, price a
product, fix a process, lead a team, and pick and defend a strategy.

The platform marks multiple choice only. Questions use five formats: concept-check, calculation, framework-application,
data-interpretation and case-decision. Quantitative areas (accounting, finance, statistics, operations, economics) lean on calculation
and data-interpretation. Strategy, OB, negotiation and ethics lean on case-decision. Multiple choice trains *recognising* the right move;
negotiation, leadership and communication also need practice outside the platform.

## How the research was done

GLM 5.3 Flash (through opencode) read the curriculum pages of 8 programs: HBS, Stanford GSB, Wharton, INSEAD, LBS, Sasin (Chula), NIDA and
Thammasat. It also read the AACSB 2026 Global Standards. Claude reviewed the work twice:

1. v1 rejected: it covered admissions and ROI instead of the curriculum, left out the Thai programs, and claimed URLs it had not read.
2. v2 accepted with changes: 5/8 programs sourced. The review gave working URLs for Wharton, LBS and Sasin, and asked for concrete
   concepts with formulas plus a section on what this means for self-study.
3. v3 is final: 8/8 programs sourced. The reviewer checked the key claims against the live pages: HBS DSAIL, Thammasat's prerequisites,
   Sasin's 11 required courses and the LBS core.

What the research found (8 programs):

| Area | Core in | Topic here |
|---|---|---|
| Accounting, finance, marketing, OB/leadership, economics, statistics/analytics | 8/8 | 2-9 |
| Strategy, operations, ethics/governance/ESG | 7/8 | 8, 11, 14 |
| Integrative capstone / simulation / project | 5/8 | 15 |
| Entrepreneurship (required) | 2/8 (HBS, Sasin) | 13 |
| Communication, digital/AI, negotiation, law, decision biases, people analytics | core options or electives | 10, 12, 14 |

AACSB does not list required subjects. It is outcomes-based, but it explicitly pushes digital/AI literacy, experiential learning and
societal impact.

## Topics (in suggested order, ~48 weeks at ~8 h/week)

| # | Topic | Concepts | Weight |
|---|---|---|---|
| 1 | Business foundations | value creation and business models, POLC and business forms, business math | 0.75 |
| 2 | Statistics and analytics | descriptive stats, inference, regression, A/B tests, decision trees, LP + simulation | 1.25 |
| 3 | Managerial economics | elasticity, costs, market structures and pricing, game theory, market failure, macro, exchange rates | 1.0 |
| 4 | Financial accounting | accounting equation and accrual, the 3 statements, TFRS recognition, ratios/DuPont, earnings quality | 1.25 |
| 5 | Managerial accounting | CVP, ABC, relevant cost, budgets and variances, performance control and transfer pricing | 1.0 |
| 6 | Corporate finance | TVM, bonds and stocks, NPV/IRR, CAPM, WACC, capital structure, DCF and multiples, working capital | 1.5 |
| 7 | Marketing | research and insight, STP, 4P/7P, pricing, brand, CLV/CAC, digital funnel | 1.25 |
| 8 | Operations | process and Little's law, forecasting, inventory, quality/lean, supply chain, projects/agile | 1.25 |
| 9 | OB, leadership and HR | motivation, teams, leadership, power, culture and structure, change, HRM, people analytics | 1.25 |
| 10 | Decisions, negotiation, communication | biases, BATNA/ZOPA, integrative negotiation, pyramid principle | 0.75 |
| 11 | Strategy | five forces, competitive advantage, VRIO, competitive dynamics, corporate, global, execution | 1.5 |
| 12 | Innovation, digital and AI | disruption, design thinking, platforms, digital transformation, AI for managers | 1.0 |
| 13 | Entrepreneurship and family business | lean startup, unit economics, venture financing, family business | 0.75 |
| 14 | Ethics, governance, ESG and law | ethics, governance/agency, ESG reporting, sustainability strategy, business law | 1.0 |
| 15 | Capstone | case method, financial model, 3 integrated cases (growth, turnaround, disruption) | 1.0 |

## Four terms (like a two-year MBA's core, compressed)

- **Term 1, foundations (weeks 1-12):** Topics 1, 2, 3, 4, plus `management-functions` and `managerial-communication`.
- **Term 2, functional core I (weeks 13-24):** Topics 5, 6, 7.
- **Term 3, functional core II (weeks 25-36):** Topics 8, 9, 10, 14.
- **Term 4, integration (weeks 37-48):** Topics 11, 12, 13, then 15 last.

The order follows the research: accounting before finance (Thammasat BA 610 → BA 620), operations before strategy (BA 640 → BA 701/702),
and the functional core before strategy and the capstone, as at all 8 schools.

## Thai context

The Course is written for Thai Learners. Accounting follows TFRS (TFRS 15, TFRS 16), governance follows SEC/SET principles and the 56-1 One
Report, and law covers PDPA and Thai company forms. Macroeconomics uses the Bank of Thailand's MPC and the baht exchange rate. Strategy
and the cases use ASEAN expansion. Family business is a Concept because Sasin offers it as a concentration and many Thai firms are family-owned.

## Next steps (per docs/adding-a-course-to-production.md)

1. Write `authoring-brief.md`: Lesson language (Thai with English terms), structure, how to write calculation and case-decision Questions.
2. Author the Lessons and Questions, run verification, import the graph and load the content on the homelab.
