# Handoff: Incident Response content (run 1, 2026-12-19)

What the first run produced for Course `incident-response`, how it was made, and what the next run should do.
Vocabulary: [CONTEXT.md](../../CONTEXT.md). Workflow: [docs/adding-a-course-to-production.md](../../docs/adding-a-course-to-production.md).

## Status

| Item | Target | Run 1 result |
|---|---|---|
| Research + outline | sources, methodology map | [outline.md](outline.md) (NIST 800-61r3, GCIH, GCFA/FOR508, ECIH, BTL1, CISA playbooks, PEAK, ACH, Thai law) |
| Knowledge graph | | 16 Topics, 62 Concepts, 83 Prerequisites ([graph.yaml](graph.yaml)); `make graph-check COURSE=incident-response` passes |
| Authoring brief | per runbook step 3 | [authoring-brief.md](authoring-brief.md) |
| Lessons | 1 per Concept, Thai with English terms | 62 / 62; headings แนวคิดหลัก / ตัวอย่าง / สมมติฐานและการตรวจสอบ / ข้อผิดพลาดที่พบบ่อย / ในงานจริง |
| Questions | 12 per Concept, 4 choices | **744** (12 × 62); difficulty 4/5/3 per Concept; ≥ 3 formats and ≥ 2 hypothesis-reasoning per Concept |
| Local validation | `content_load.py` clean | 0 errors, 0 warnings on all 16 files |
| Length bias | ≤ ~30% per Concept | correct answer is the longest choice in 19% and the shortest in 15% overall; no Concept above 4/12 |
| Independent verification | separate verifier per Topic | **744 / 744 match** (see below) |
| Production load | runbook steps 6-9 | **done 2026-12-19**: graph imported (16 / 62 / 83), 62 Lessons, 744 Questions created; verification submitted: **744 / 744 Active**, 0 Draft, every Concept 12 Active primary |
| Mock Exams | n/a | not planned (no exam) |

Production Course id `7bbad284-9a5b-4657-9b5e-c303bb13b2ce`.
Database backup taken before the load: `~/tutor-platform/backups/tutor-before-incident-response-20261219-101301.sql.gz` on the homelab.
Loader dir `~/tutor-platform/incident-response-load/` (its `data/` with the answer keys was deleted after verification;
`answers/` holds the key-free verifier answers, `submit.log` the submission result).

## Where the content lives

- `content/incident-response/authored/NN-<topic>.yaml` (source) and `.json` (compiled, seed `20261128`). Gitignored: they contain
  the answer keys. Back them up before the load; the workstation is the only copy.
- `/home/thekogo/verify-incident-response/`: the key-free question sets (`NN-questions.md`) and the verifiers' answers
  (`NN-answers.json`, local ids `NN-<index>`). No keys. Needed for the prod verification step.

## How run 1 was made

1. Research (structure only, no course text copied); the sources and which facts are sourced vs. inferred are in the graph header.
2. 16 author agents, one per Topic, wrote the YAML from the brief, compiled it, ran `content_load.py` and
   `scripts/content_length_bias.py`, and fixed length bias (first drafts had the correct answer longest in 31-91% of Questions).
   Topics 15 and 16 checked legal and case facts against primary or law-firm sources (URLs in their Lessons' sources lists
   and in the agents' reports summarised below).
3. Separate verifier agents that never saw the keys or authored files answered every Question from
   `scripts/content_verify_sets.py make` output; `... check` compared them with the keys. Flagged wording was fixed in place
   (06-010, 06-018, 09-009, 09-023, 09-027, 12-004, 13-029, 08-046 Lesson, 08-058) and the affected Topics were re-verified,
   except 08-058, whose correct choice was reworded afterwards (Sysmon 7 named as the source of the DLL hash) without changing
   which choice is correct.
4. A rate-limit interruption wiped the scratchpad mid-run; several authors rebuilt their drafts from context. All files were
   recompiled and revalidated afterwards, and verification was rerun on the final files.

## Known gaps and risks

- **Thai law (Topic 15)**: Cybersecurity Act ss.49/57/58/60/65/67/68/73 were read in the DSI-hosted Gazette copy and the KMUTT
  English translation. The 24-hour CII reporting rule (กกม. notification, effective 20 Jun 2024) and PDPA s.37(4) come from
  law-firm summaries (Tilleke & Gibbins, DLA Piper), not the primary text. A 2025 draft amendment is described as a draft.
  Re-check before each review cycle.
- **ATT&CK v18/v19 (Topic 3 Lesson)**: Data Sources → Detection Strategies (v18) is confirmed by MITRE; the Defense Evasion →
  Stealth (TA0005) + Defense Impairment (TA0112) split (v19) is confirmed only by Sophos and Elastic docs. No Question depends on it.
- **Facts stated from author knowledge** (not web-checked) are listed per Topic in the agents' reports; the most worth a spot
  check: Shimcache/Amcache/BAM behaviour by Windows version (Topic 8), ICD 203 probability bands (Topic 4), CSF 2.0 RS.MI IDs
  (Topic 14), GuardDuty finding names (Topic 13).
- **Case studies (Topic 16)**: where sources disagree (Maersk's surviving DC: Ghana vs. Lagos; device counts) the Lesson stays
  general. Figures come from CISA, FireEye/Mandiant, Senate testimony and Maersk statements.
- Lesson length was estimated, not counted (Thai has no word spaces); some Lessons may sit just under 600 words.

## Next steps

1. Done 2026-12-19: prod backup, graph import, load, and verification via
   `COURSE=incident-response python3 scripts/content_submit_verifications.py answers data/[0-9][0-9]-*.json` (dry run first;
   it matches Drafts by stem+choice hash, so the author never picks an answer): 744 matched, 0 Draft.
2. Owner review on https://tutor.ponlawat.me: Course Access, Placement Test, a Lesson and a Quiz per Topic.
3. Commit the graph, `graph.md`, outline, brief, handoff and the three new scripts (never the authored files).
