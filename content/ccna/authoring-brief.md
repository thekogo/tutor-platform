# Authoring brief: CCNA 200-301 v2.0 (course slug `ccna`)

You are the Content Admin author for one Topic of the CCNA Course. Read [graph.yaml](graph.yaml) first. Its header gives the
v2.0 exam domains, weights, sources and the Packet Tracer decision. The `# technique:` comment above each Concept is what that
Concept's Lesson, lab and Questions must teach. Domain terms: [CONTEXT.md](../../CONTEXT.md).

The Learner studies for CCNA **v2.0** (live from 2027-02-03) and practises every Concept in **Cisco Packet Tracer** (8.2.x).
Lessons must be deep enough to learn the topic from, not a summary, and every Lesson ends in a lab they can build.

## Output

One YAML file per Topic at `content/ccna/authored/<NN>-<topic-slug>.yaml` (gitignored, because it holds the answer keys), in
the compact format of [the System Design brief](../system-design/authoring-brief.md#output). Compile and validate:

```bash
python3 scripts/content_compile.py content/ccna/authored/*.yaml --seed 20261129
COURSE=ccna LABELS=ABCD python3 scripts/content_load.py content/ccna/authored/*.json
```

## Language

English throughout. Use Cisco's own command syntax and terms.

## Lessons (one per Concept, ~1,500-2,800 words)

Headings, in this order:

1. `## Key ideas`: the mechanism from first principles, in depth: how it works on the wire, the defaults and numbers that matter
   (timers, ADs, ports, ranges), and the rules the exam tests. Use sub-headings (`###`) and tables freely.
2. `## Example`: one worked example: a subnetting calculation, an election worked step by step, or annotated `show` output.
3. `## IOS commands`: a table of configuration and verification commands with what each does.
4. `## Lab (Packet Tracer)`: the hands-on part, with these sub-headings:
   - `### Topology`: an ASCII diagram in a code block, plus the exact Packet Tracer device models (2960-24TT, 3650-24PS, ISR4331,
     2911, PC-PT, Server-PT, Laptop-PT, AccessPoint-PT-AC, WLC-3504...) and cable types.
   - `### Addressing`: a table (device, interface, address/prefix, VLAN, gateway).
   - `### Tasks`: numbered steps with the full commands in code blocks.
   - `### Verify`: the commands to run and what correct output looks like (abridged and realistic, not invented detail).
   - `### Break it and fix it`: one or two faults to introduce, with the symptom to look for. Then `### Fix` gives the fix.
   - Where Packet Tracer does not emulate a feature (or support is version-dependent), say so in a `> **Packet Tracer note:**`
     block and give the closest PT exercise and an outside option (Cisco CML, DevNet sandbox, a real device).
5. `## Common mistakes`: 4-6 bullets.
6. `## Exam tips`: what v2.0 asks about this topic and the facts worth memorising.

Code blocks: `text` for IOS sessions and output, `yaml` for Ansible. Prompts in IOS sessions look like `R1(config-if)#`.

## Formats (the `f` field)

- `concept-check`: what a protocol or feature does, guarantees or defaults to.
- `command-choice`: a goal, and four IOS (or host) commands; exactly one achieves it. Distractors are real commands in the wrong
  mode, with the wrong keyword or argument order, or with a side effect.
- `output-reading`: an abridged `show`/`ping`/`traceroute`/log output in a `text` code block, asking what it shows.
- `troubleshooting`: symptoms (and often a config or output snippet), asking for the root cause or the fix.
- `calculation`: subnetting, EUI-64, OSPF cost, election or wildcard arithmetic. Give every input. Show the working in the Explanation.

Each Concept uses at least 3 formats. Concepts with configuration lean on `command-choice`, `output-reading` and `troubleshooting`.

## Per Concept (12 Questions)

- Difficulty mix: 4 x 1, 5 x 2, 3 x 3. 1 = recall; 2 = apply to a short scenario; 3 = two-step reasoning or a subtle distinction.
- Exactly one defensible answer. No "all/none of the above". Keep choices similar in length; do not let the correct one be the
  longest by habit.
- Every Question stands alone (no reference to the Lesson or other Questions).
- Facts must be correct for current Cisco IOS / IOS XE. Where Packet Tracer differs from real IOS, ask about real IOS.

## Explanation

2-5 sentences. Why the right answer is right, and why the most tempting distractor is wrong. Never name a choice by its letter
(the compiler shuffles them). The compiler adds `Answer: X.` in front.
