# Handoff: MBA Core content (complete: all 15 Topics live on prod since 2026-12-27)

What run 1 has produced for Course `mba` so far, how it was made, and what to do next.
Vocabulary: [CONTEXT.md](../../CONTEXT.md). Workflow: [docs/adding-a-course-to-production.md](../../docs/adding-a-course-to-production.md).

## Status

| Item | Target | Now |
|---|---|---|
| Research | curricula of real MBA programs | done: [research.md](research.md), 8 programs + AACSB, 3 GLM drafts with 2 Claude reviews |
| Knowledge graph | MBA core | 15 Topics, 85 Concepts, 125 Prerequisites ([graph.yaml](graph.yaml)); `make graph-check COURSE=mba` passes |
| Outline | study plan | [outline.md](outline.md): 4 terms, ~48 weeks |
| Authoring brief | runbook step 3 | [authoring-brief.md](authoring-brief.md), **revised mid-run** with stricter rules (see below) |
| Lessons | 85, Thai | **85 written, 85 live** |
| Questions | 12 per Concept = 1,020 | **1,020 written**, all to the revised brief |
| Local verification | blind verifier matches keys | 01-07: all match except 05-018 (verifier's error, key right). 08-15: 528/528 (08 72, 09 96, 10 48, 11 84, 12 60, 13 48, 14 60, 15 60) |
| Production | runbook steps 6-8 | **1,020 active (12 per Concept), draft 0, flagged 0, 85 Lessons.** 01-07 Questions loaded 2026-12-22, 08-15 loaded once 2026-12-27. Backups on the homelab: `backups/tutor-before-mba-questions-20261222.sql.gz`, `backups/tutor-before-mba-08-15-20261227-005840.sql.gz` |

Production Course id `2eba55d9-86c3-453e-82c8-c963ab531a73`.
DB backup before the load: `~/tutor-platform/backups/tutor-before-mba-20261221-020730.sql.gz` on the homelab.
Loader dir `~/tutor-platform/mba-load/` (scripts, graph, `data/graph-args.json`; the Topic JSONs with keys were deleted after loading).

## Per-Topic state

| NN | Topic | Author | Brief version | Verified | Notes |
|---|---|---|---|---|---|
| 01 | foundations | GLM, revised by GLM | **new** | 36/36 | final |
| 02 | quant-analytics | Sonnet, revised by GLM | **new** | 72/72 | final |
| 03 | economics | Sonnet, revised by GLM | **new** | 84/84 | final; Claude fixed 3 stems (plastic-bag ban, versioning distractor, tariff DDP) |
| 04 | financial-accounting | Sonnet, then revised by Sonnet | **new** | old 60/60, revised 60/60 | the model to copy: reviewed by Claude, every number rechecked |
| 05 | managerial-accounting | Sonnet, revised by GLM | **new** | 59/60 | final; miss 05-018 was the verifier's error |
| 06 | corporate-finance | Sonnet, revised by GLM | **new** | 96/96 | final; Claude fixed capital-structure stem and credit-terms explanation |
| 07 | marketing | Sonnet, revised by GLM | **new** | 84/84 | final; Claude fixed the price-premium value (0.18/1.18) |
| 08 | operations | Sonnet, revised by Sonnet | **new** | 72/72 | final |
| 09 | org-behavior | Sonnet | **new** | 96/96 | final; leadership Lesson and Question 27 use Blanchard's SLII style names |
| 10 | decisions-negotiation | Sonnet | **new** | 48/48 | final |
| 11 | strategy | Sonnet | **new** | 84/84 | final |
| 12 | digital-innovation | Sonnet | **new** | 60/60 | final |
| 13 | entrepreneurship | Sonnet | **new** | 48/48 | final |
| 14 | ethics-governance | Sonnet | **new** | 60/60 | final; statute rules checked on the web, but a Thai-law reviewer has not read it |
| 15 | capstone | Claude (Opus) | **new** | 60/60 | final |

Check the state at any time:

```bash
for f in content/mba/authored/*.yaml; do python3 content/mba/check_mix.py $f | grep -c "<--"; done   # Concepts failing the mix rules
for f in content/mba/authored/*.json; do python3 scripts/content_length_bias.py $f | head -1; done
```

## Where the content lives

The authored files hold the answer keys, so they are **not in git** (`content/*/authored/` is gitignored):

- `content/mba/authored/NN-<topic>.yaml`: the source (compact format, see the brief), and `.json` compiled by `scripts/content_compile.py`.
- `/home/thekogo/verify-mba/`: verification work kept out of the scratchpad. `verify/NN-questions.md` (key-free sets),
  `verify/NN-answers.json` (verifier answers), `verify.sh NN` (runs a blind GLM verifier on Topic NN and compares answers with the key),
  plus the research drafts v1/v2 and the two research reviews.
  Revision pass tooling: `revise.sh NN...` (one sequential GLM lane: prompts `prompts/revise-common.md` + `prompts/tNN.md`, log
  `logs/reviseNN.log`, GLM's report `logs/report-NN.md`), `push-lessons.sh NN` (upserts Topic NN's Lessons to prod, Questions skipped),
  `authored-backup-20261222/` (the authored files before the revision pass, used to diff new Questions).

The workstation is the only copy of the authored files.

## How run 1 was made

1. **Research**: GLM 5.3 Flash (opencode) read 8 curriculum pages (HBS, Stanford GSB, Wharton, INSEAD, LBS, Sasin, NIDA, Thammasat) and
   the AACSB 2026 standards. Claude reviewed it twice. v1 was rejected (off topic, invented URLs). v2 was accepted with changes. v3 is
   final, and Claude checked its key claims against the live pages.
2. **Graph**: Claude wrote the graph from the research. The Topics follow the subjects that are core in most programs. The prerequisite
   order follows the term placement at all 8 schools and Thammasat's printed prerequisites.
3. **Authoring**: one author per Topic, running in parallel. Sonnet subagents wrote 02-08 and GLM wrote 01. Each author runs the checks
   in the brief and fixes until they pass.
4. **Review**: Claude read Lessons and samples, rechecked every flagged and multi-step calculation, and spot-checked TFRS, statistics and
   law facts. No factual errors were found in 01, 02, 04 and 05.
5. **Blind verification**: the author never verifies its own work. GLM verifies Sonnet's Topics and Sonnet verifies GLM's, using only the
   key-free `NN-questions.md`.
6. **Quality review led to a new brief.** Keys were right, but the Questions tested mostly recall and calculation, case-decision
   distractors were strawmen, some correct answers were much longer than the distractors, and some d3 items were one-step. The brief now
   has "What an MBA measures" (know → compute → decide, with the decisions to test per area), mix rules, a no-strawman rule, a length
   rule, and a "two reasoning steps" rule for d3. Two checkers enforce it:
   - `scripts/content_length_bias.py` (changed): also flags any Question whose correct answer is > 1.5x the mean distractor length,
     and exits 1 when anything is flagged.
   - `content/mba/check_mix.py` (new): per Concept, ≤ 3 concept-check, ≥ 3 case-decision + framework-application (≥ 2 case-decision),
     ≥ 4 calculation for quantitative Concepts, no d3 concept-check or framework-application.
7. **Topic 04 was revised** to the new brief as the pilot (20 Questions replaced, 17 new decision Questions, `ในงานจริง` rewritten).
   Claude reviewed every new case-decision Question and rechecked every number.
8. **Partial deploy** (user's choice): graph + Lessons only, so the Course can be seen on prod before the Questions are final.
   `scripts/content_load.py` got a `--lessons-only` flag for this. Lessons are upserted, so re-running is safe.

## Lessons learned

- **GLM 5.3 Flash** writes good Thai and correct numbers, but it is ~2.5x slower than Sonnet (about 17 min for the smallest Topic).
  Running 5 GLM jobs at once hit the z.ai rate limit. Run at most 1-2 GLM jobs in parallel. It works well as a cheap blind verifier.
- **Sonnet** writes a 6-8 Concept Topic in 6-13 minutes with correct arithmetic (it checks with python3), but under the old brief it
  defaulted to recall- and calculation-heavy Questions. Give it the MBA-decision situations explicitly: the 04 revision prompt listed
  2-5 situations per Concept, and that worked.
- **GLM as reviser** (2026-12-22): with a per-Topic prompt listing the decision situations, GLM revised a Topic in 15-20 min, passed
  check_mix and the length check itself, and got the arithmetic right. Two lanes in parallel did not hit the rate limit. Its misses
  were stem gaps (a fact the answer relies on but the stem does not state) and one wrong premium formula: Claude must still read every
  new case-decision Question, and the Sonnet blind verifier's notes find the rest.
- A Sonnet verifier once wrote ids as `06-00` instead of `06-000`, which reads as 0/96. Normalize the ids before calling it a failure.
- `opencode run -c` continues the most recent session, which may not be yours. Pass `--session` or start fresh.
- Lesson length: the authors measure in characters (3,000-4,800 Thai characters, roughly 600-900 words). The loader does not check it.

## Run 2 (2026-12-27): Topics 08-15

- Sonnet subagents in parallel wrote 09-14 and revised 08; Claude wrote 15. Claude reviewed every Question and Lesson, a different Sonnet
  agent answered each key-free set blind, and every Question changed after that was re-verified alone (`verify-mba/reverify/`).
- Tools in `/home/thekogo/verify-mba/`: `gate.py NN [--draft]` (all mechanical checks), `review-prep.sh NN OUTDIR` (gate, blind set, dumps),
  `show.py NN [a b|L]` (print with keys), `overlap.py NN` (text shared by a Lesson example and a Question), prompts in `prompts/`.
- **Rule learned: a Lesson example must not solve a Question's scenario.** Authors do this often (found in 09, 10, 11, 12, 14, 15), and
  `overlap.py` only finds shared wording, so read for it. Change the Lesson example when possible: no re-verification is needed.
- The authored files are backed up in `verify-mba/authored-backup-20261227/`, on the same workstation only.

## Next steps

1. **Never run `content_load.py --write` for `mba` again**: it would duplicate Questions. Use `update_question` / `retire_question` for
   Questions and `push-lessons.sh NN` (upsert) for Lessons. In `get_pool_stats`, `active_primary` is the real count per Concept;
   `active` also counts `also`-linked Questions.
2. Owner check as a Learner on https://tutor.ponlawat.me (grant Course Access if needed).
3. Topic 14 `business-law` and `corporate-governance`: have someone who knows Thai law read them. The trade secret definition and the PDPA
   articles were checked against secondary or English text only.
4. Optional: Mock Exams (runbook step 10).
5. Commit graph, graph.md, outline, research, brief, handoff, check_mix.py and the script changes on a new branch (never the
   authored files). The current branch `feat/concept-faq` holds unrelated uncommitted work.

## Visualizations (2027-01-01)

- 63 interactive figures in 60 Lessons, live on production. Sources: `visualizations/<slug>.yaml`; each Lesson in `authored/` has a
  `{{visualization: <slug>}}` line at the end of its example. How to write one: `docs/visualizations.md`.
- The 25 Lessons without one are mostly frameworks and cases, where a figure would only repeat the text.
- A figure starts at the Lesson's example numbers, and its `cases` are that example's results.
- Fixed on the way: `valuation-dcf-multiples`, EV at g = 4% is 1,954 (was 1,955).
- **`push-lessons.sh` needs `visualizations.py` and the `visualizations/` folder in `mba-load/` now.** Use `scripts/lesson_load.py` from
  `~/tutor-platform/mba-visualization-load/` on the homelab instead, as done for this load.
- Authored files before this change: `/home/thekogo/verify-mba/authored-backup-20270101-before-viz/`.
