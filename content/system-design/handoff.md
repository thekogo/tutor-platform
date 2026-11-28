# Handoff: System Design content (run 1, 2026-11-28)

What the first run produced for Course `system-design`, how it was made, and what the next run should do.
Vocabulary: [CONTEXT.md](../../CONTEXT.md). Workflow: [docs/adding-a-course-to-production.md](../../docs/adding-a-course-to-production.md).

## Status

| Item | Target | Run 1 result |
|---|---|---|
| Knowledge graph | 18 Topics from the reference syllabus | 18 Topics, 66 Concepts, 122 Prerequisites ([graph.yaml](graph.yaml)); `make graph-check COURSE=system-design` passes |
| Authoring brief | per runbook step 3 | [authoring-brief.md](authoring-brief.md) |
| Lessons | 1 per Concept, English | 66 / 66 (506-756 words; headings Key ideas / Example / Tradeoffs / Common mistakes / In an interview) |
| Questions | 12 per Concept, 4 choices A-D | **792** (12 × 66); difficulty 4/5/3 per Concept; keys exactly 3 × A/B/C/D per Concept; ≥ 3 formats per Concept |
| Local validation | `content_load.py` clean | **0 errors, 0 warnings** on all 18 files |
| Production load | runbook steps 6-8 | **done 2026-11-28**: graph imported (18 / 66 / 122), 66 Lessons, 792 Questions created |
| Verification | independent pass | **792 / 792 Active on prod**, 0 Draft, 0 Flagged; every Concept has 12 Active primary Questions |
| Mock Exams | n/a | not planned (no exam) |

Production Course id `79c9f867-8897-42a2-95d0-c48292eacbb9`.
Database backup taken before the load: `~/tutor-platform/backups/tutor-before-system-design-20261128-223543.sql.gz` on the homelab.
Loader dir `~/tutor-platform/system-design-load/` (its `data/` with the answer keys was deleted after verification;
`verification-results.json` maps local ids to prod Question ids).

## Where the content lives

The authored files hold the answer keys, so they are **not in git** (`content/*/authored/` is gitignored):

- `content/system-design/authored/NN-<topic>.yaml`: the source, in a compact format (see the brief).
- `content/system-design/authored/NN-<topic>.json`: compiled by `scripts/content_compile.py` (seed `20261128`), ready for
  `content_load.py --write`.

Back these up somewhere safe before the load if the workstation is the only copy.

## How run 1 was made

1. Structure from Fanout's [System Design course overview](https://fanout.sh/system/overview): the 18 module titles became Topics, and
   1-6 lesson titles per module were merged into each Concept. The lesson bodies are paid and were not used. All text was written from
   scratch.
2. One YAML file per Topic was written by one author (Claude) in this session. `scripts/content_compile.py` shuffles each Question's
   choices and spreads correct answers evenly across A-D per Concept. Explanations never name choice letters, because of that shuffle.
3. **Length bias check**: the correct answer was at first the longest choice in ~80% of Questions. Correct answers were shortened and
   distractors rebalanced, so now the correct answer is the longest in 18% and the shortest in 7% (chance = 25%).
4. Case-study facts (Dynamo, Stripe, Discord, GitLab) come from the companies' own write-ups. Numbers were left out where unsure.

## Known gaps and risks

- **Local verification only.** Separate verifier agents that never saw the keys answered all 792 Questions from stems and choices.
  The first pass matched 683 of 684 readable answers. The one miss (02-29, retry count) was a real stem error and was fixed. One
  verifier's output (Topics 10-12) had corrupt labels and was rerun. Seven reworded Questions (02-29, 04-27, 05-34, 07-22, 08-42,
  09-25, 11-06) were re-verified with Topics 10-12, and the final result is 792 / 792 matching.
- **How prod verification was done**: `scripts/submit_verifications.py` (in the loader dir) listed the Drafts and submitted the
  verifiers' recorded answers, each matched to its prod Question by a hash of stem + choices. All 792 texts matched exactly what the
  verifiers saw, so the author never chose an answer. The result: 792 matched, and every Question became Active.
- Estimation Questions use rounded arithmetic. Choices are ≥ 2× apart, but a verifier should flag any that rounding could flip.
- Case-study numbers (Discord's 177 → 72 nodes and p99 figures; GitLab's ~300 GB and ~6 h) should be spot-checked against the
  original posts before going live.
- Topics 7, 9, 10, 12 and 13 are specialised. Learners aiming only at interviews can skim them. exam_weight already ranks them lower.

## Next steps

1. Owner review on https://tutor.ponlawat.me (step 11): grant Course Access if needed, take the Placement Test, open a Lesson and a
   Quiz per Topic. Fix anything with `update_question` / `upsert_lesson` (or `retire_question`). Do not re-run `--write`, because it duplicates Questions.
2. Spot-check the case-study numbers against the original posts.
3. Commit the graph, brief, outline, handoff and scripts on `feat/system-design-course` and open a PR (never the authored files).
