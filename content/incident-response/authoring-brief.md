# Authoring brief: Cyber Security Incident Response (course slug `incident-response`)

You are the Content Admin author for one Topic of the Incident Response Course. Read [graph.yaml](graph.yaml) first. Its header
explains the goal (handle an incident end to end and reason with testable hypotheses) and the sources. The `# technique:` comment
above each Concept is what that Concept's Lesson and Questions must teach and exercise. Background and the investigation method:
[outline.md](outline.md). Domain terms: [CONTEXT.md](../../CONTEXT.md).

## Output

Write ONE YAML file per Topic at `content/incident-response/authored/<NN>-<topic-slug>.yaml` (gitignored, because it contains the
answer keys), in the compact format described in [content/system-design/authoring-brief.md](../system-design/authoring-brief.md)
(`lessons` + `questions` with `c`, `also`, `d`, `f`, `q`, `a`, `x`, `why`). Then:

```bash
python3 scripts/content_compile.py content/incident-response/authored/*.yaml
COURSE=incident-response LABELS=ABCD python3 scripts/content_load.py content/incident-response/authored/*.json
```

## Language

- Lessons, stems, choices and Explanations in **Thai**, with technical terms kept in **English** the way Thai practitioners say
  them (containment, lateral movement, Event ID 4624, hypothesis, chain of custody). Give the Thai gloss on first use in a Lesson
  where one is common (เช่น การควบคุมความเสียหาย (containment)).
- Log lines, commands, rule text, file paths and registry keys stay verbatim in code blocks.
- Topic and Concept names stay in English (they are already in graph.yaml).

## Lessons (one per Concept, 600-1000 words)

Headings, in this order:

1. `## แนวคิดหลัก`: the idea from first principles, with the facts a responder must know cold (IDs, fields, phases).
2. `## ตัวอย่าง`: one worked example: an artifact with its interpretation, a short incident timeline, or a decision with reasons.
3. `## สมมติฐานและการตรวจสอบ`: how this Concept is used in reasoning: which hypotheses it helps form, what evidence would confirm
   or refute them, and what its blind spots are (when absence of this artifact proves nothing).
4. `## ข้อผิดพลาดที่พบบ่อย`: 3-5 bullets.
5. `## ในงานจริง`: how a responder uses it on the job, which tools, and a one-line takeaway.

Case-study Concepts give the context, the timeline of detection and response, what responders decided and why, and the
transferable lessons. Facts must come from the public sources named in the `# technique:` note. Do not invent numbers or dates;
if unsure, leave them out. The Thai law Concept must quote section numbers only after checking the Royal Gazette text.

## Formats (the `f` field)

- `concept-check`: what a framework, phase, artifact or technique is, shows or guarantees.
- `scenario-decision`: a short incident situation; the best next action. Most Questions should use this or `artifact-analysis`.
- `artifact-analysis`: a log line, event record, command line, Zeek/PCAP excerpt, registry value or Volatility output in a code
  block; ask what it shows, which technique it indicates, or what it does NOT prove. Artifacts must be realistic and internally
  consistent (field names, IDs, time formats).
- `hypothesis-reasoning`: given observations, the best-supported hypothesis; or, given a hypothesis, the most diagnostic evidence
  to collect, the evidence that would refute it, or the bias at work.
- `prioritization`: severity, order of collection (order of volatility), or order of response actions.

Every Question stands alone. Do not refer to other Questions or to the Lesson.

## Per Concept (12 Questions)

- Difficulty mix: 4 x 1, 5 x 2, 3 x 3.
  - 1: recall or recognition (an Event ID, a phase, a framework element).
  - 2: apply it to a short scenario or artifact.
  - 3: two-step reasoning: combine two artifacts, weigh competing hypotheses, or choose between two defensible-looking actions
    where the stem's facts decide. Still exactly one defensible answer.
- Use at least 3 different formats per Concept, and at least 2 `hypothesis-reasoning` Questions per Concept outside Topic 4 too,
  so the reasoning thread runs through the whole Course.
- Exactly ONE defensibly correct answer. "It depends" is never a choice. The stem states the facts that decide it (e.g. whether
  evidence has been collected, whether scope is known, whether the business accepts downtime).
- Distractors are real responder mistakes: wiping before imaging, containing before scoping, resetting one password when the
  domain is compromised, treating an artifact as proof of execution when it only proves presence, trusting one alert, anchoring on
  the first hypothesis, confusing similar Event IDs or logon types.
- No "all / none of the above". Keep choices of similar length; the correct answer must not be the longest by habit.
- Original content only. Tools and standards may be named (Volatility, Zeek, KAPE, Velociraptor, Sysmon, Sigma). Scenarios use
  fictional organizations (บริษัท สยามโลจิสติกส์ จำกัด) and RFC 5737 / RFC 1918 addresses and `example.com`-style domains,
  never real victims, real malicious domains or live IOCs.
- Teach defense and investigation. Describe attacker techniques at the level needed to recognize their evidence; no working
  exploit or evasion recipes.

## Explanation

2-5 sentences in Thai. Say why the right answer is right and why the most tempting distractor is wrong. Never name a choice by its
letter (the compiler shuffles them); refer to choices by content. The compiler adds `Answer: X.` in front.

## Self-checks before handing a Topic over

- Event IDs, logon types, Volatility plugin names, Zeek log fields and framework element names are correct (check against official
  docs when unsure).
- Length bias: the correct answer is the longest choice in no more than ~30% of a Concept's Questions (System Design run 1 found 80%
  before fixing).
- Independent verification follows [docs/adding-a-course-to-production.md](../../docs/adding-a-course-to-production.md) step 9:
  the author never verifies their own Questions.
