# Handoff: CCNA 200-301 v2.0 content (run 1, 2026-11-29 → 2026-12-03)

What the first run produced for Course `ccna`, how it was made, and what the next run should do.
Vocabulary: [CONTEXT.md](../../CONTEXT.md). Workflow: [docs/adding-a-course-to-production.md](../../docs/adding-a-course-to-production.md).

## Status

| Item | Target | Run 1 result |
|---|---|---|
| Knowledge graph | v2.0 exam topics (live 2027-02-03) | 9 Topics, 38 Concepts, 51 Prerequisites ([graph.yaml](graph.yaml)); `make graph-check COURSE=ccna` passes |
| Authoring brief | runbook step 3 | [authoring-brief.md](authoring-brief.md) |
| Lessons | 1 per Concept, English, with a Packet Tracer lab | 38 / 38 (about 1,250-2,800 words; Key ideas / Example / IOS commands / Lab / Common mistakes / Exam tips) |
| Questions | 12 per Concept, 4 choices A-D | **456** (12 × 38); difficulty 4/5/3 per Concept; keys exactly 3 × A/B/C/D per Concept; ≥ 3 formats per Concept |
| Local validation | `content_load.py` clean | **0 errors, 0 warnings** on all 9 files |
| Local verification | independent pass | **456 / 456 matching** (see below); 4 Questions fixed after verifier flags |
| Production load | runbook steps 6-8 | **done 2026-12-03**: graph imported (9 / 38 / 51), 38 Lessons, 456 Questions created |
| Prod verification | runbook step 9 | **456 / 456 Active**, 0 Draft, 0 Flagged; every Concept has 12 Active primary Questions (4/5/3) |
| Mock Exams | optional | not created |

Production Course id `dec62e29-38a5-4876-a1ff-a3c910558960`.
Database backup taken before the load: `~/tutor-platform/backups/tutor-before-ccna-20261203-002229.sql.gz` on the homelab.
Loader dir `~/tutor-platform/ccna-load/` (its `data/` with the answer keys was deleted after verification;
`verification-results.json` maps local ids to prod Question ids, and `load.log` is the `--write` log).

## Where the content lives

The authored files hold the answer keys, so they are **not in git** (`content/*/authored/` is gitignored):

- `content/ccna/authored/NN-<topic>.yaml`: the source, in the compact format from the System Design brief.
- `content/ccna/authored/NN-<topic>.json`: compiled by `scripts/content_compile.py --seed 20261129`.

Back these up before the load if the workstation is the only copy.

## How run 1 was made

1. Graph researched from Cisco's v2.0 exam topics PDF (published 2026-05-20). The five domains became 9 Topics: the three
   20-25% domains were each split in two, plus a hands-on foundations Topic (Packet Tracer + IOS). Sources are in the graph.yaml header.
2. One YAML file per Topic, written by one author (Claude) on 2026-11-29 and following the brief.
3. **Quality pass (2026-12-03)**:
   - Length bias: at first the correct answer was the longest choice in 46% of Questions. About 120 Questions were rebalanced
     (distractors lengthened, a few answers shortened, correctness unchanged). Now the correct answer is the longest in 28% and
     the shortest in 10% (chance = 25%).
   - `management-approaches` and `agentic-ai-prompts` used only 2 formats. A duplicate cloud-management Question was replaced by
     an output-reading Question (a Catalyst Center northbound API call), and the QM_IDLE AI-claim Question was relabelled output-reading.
4. **Local verification (2026-12-03)**: five verifier agents that never saw the keys answered all 456 Questions from stems and
   choices only (key-free batches matched back to the keys by a hash of stem + choices). 431 matched on the first pass. The 25 misses were
   one contiguous run in one verifier's output, whose notes only restated a choice's text (e.g. it picked "Layer 2 loops" as the
   problem FHRP solves), so the output was corrupt. A fresh verifier re-answered that range (34 Questions) with reasons: 34 / 34.
   Verifiers flagged real defects, which were fixed and then re-verified (5 / 5):
   - 03-10 (ipv4-subnetting): the scenario gave B a gateway outside B's /25. It was rewritten with no gateways.
   - 07-9 (device-access-aaa): the stem claimed `aaa new-model` locks out the console. On real IOS the console is left
     unauthenticated with no default list, so the stem now uses the VTY lines.
   - 07-34 (nat-pat): "translations appear" contradicted the answer (the ISP never routes the address). It now says the hit counter
     does not increase.
   - 07-15, 07-20 (secure-file-transfer): `show flash: md5` / `show flash:` in a YAML flow list parsed as a mapping and rendered
     as `{'show flash': 'md5'}`. Now quoted, and `scripts/content_compile.py` exits on any non-text choice.
5. Lesson deviations from the brief, all deliberate: `ansible` uses `## Lab (outside Packet Tracer)`, because PT cannot run
   Ansible, and `agentic-ai-prompts` uses `## Lab (Packet Tracer + Tutor Chat)`. 11 Lessons are 1,250-1,500 words, a little under
   the brief's 1,500-word floor.

**Prod verification**: `submit_verifications.py` (the System Design script, with the Course read from `$COURSE`) listed the Drafts
and submitted the verifiers' recorded answers, each matched to its prod Question by a hash of stem + choices. All 456 texts matched
what the verifiers saw: 456 matched, 0 mismatched, 0 unknown.

## Known gaps and risks

- v2.0 is new. Topics added in v2.0 (agentic AI, containers, IaC, SCP/SFTP, RA guard) have little third-party material to check
  against, so they rely on the exam-topics PDF and Cisco documentation.
- Packet Tracer does not emulate everything (Ansible, real AI tools, some IPsec/AAA details). Those Lessons carry
  `> **Packet Tracer note:**` blocks pointing to CML, the DevNet sandbox or real gear.
- The platform marks multiple choice only. The Packet Tracer labs live in the Lessons; v2.0's hands-on lab items are not simulated.

## Next steps

1. Owner review on https://tutor.ponlawat.me: grant Course Access, take the Placement Test, open a Lesson and Quiz per Topic.
2. Optionally build a Mock Exam weighted by `exam_weight` (keep 8+ Active Questions per Concept for practice).
3. Fix anything found with `update_question` / `upsert_lesson` (or `retire_question`). Never re-run `--write`, because it duplicates Questions.
4. Commit the graph, brief, handoff and the `content_compile.py` guard on `feat/ccna-course` and open a PR (never the authored files).
