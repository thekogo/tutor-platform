"""Compile compact YAML-authored Topic files into the JSON shape content_load.py expects.

Usage: python3 scripts/content_compile.py <topic.yaml>... [--out DIR] [--seed N] [--labels ABCD]

Authoring format (one file per Topic, see content/system-design/authoring-brief.md):

    lessons:
      - concept: <slug>
        body_md: |
          ...
    questions:
      - c: <primary concept slug>
        also: [<other slug>, ...]        # optional
        d: 1 | 2 | 3                     # difficulty
        f: <question format id>
        q: |                             # stem
          ...
        a: <correct choice text>
        x: [<distractor>, <distractor>, <distractor>]
        why: |                           # explanation, must not name choice letters
          ...

The correct answer's position is assigned per Concept from a shuffled, balanced list of labels
(deterministic for a given seed), and distractors are shuffled; the explanation is prefixed
with "Answer: X." so the loader can check it against the key.
"""
import argparse
import json
import os
import random
import re
import sys

import yaml


def quote_choices(text):
    """Quote plain `a:` values and `x:` list items so colons or '#' in choice text cannot break YAML."""
    out, in_x = [], False
    for line in text.splitlines():
        m = re.match(r"^(\s*)a: (.*)$", line)
        item = re.match(r"^(\s*)- (.*)$", line)
        if m and not m.group(2).startswith(('"', "'", "|", ">")):
            line, in_x = f"{m.group(1)}a: {json.dumps(m.group(2), ensure_ascii=False)}", False
        elif re.match(r"^\s*x:\s*$", line):
            in_x = True
        elif in_x and item and not item.group(2).startswith(('"', "'")):
            line = f"{item.group(1)}- {json.dumps(item.group(2), ensure_ascii=False)}"
        elif in_x and not item:
            in_x = False
        out.append(line)
    return "\n".join(out) + "\n"


def compile_file(path, out_dir, seed, labels):
    d = yaml.safe_load(quote_choices(open(path, encoding="utf-8").read()))
    by_concept = {}
    for q in d["questions"]:
        by_concept.setdefault(q["c"], []).append(q)
    out_q = []
    for concept, qs in by_concept.items():
        rng = random.Random(f"{seed}:{concept}")
        slots = (list(labels) * (len(qs) // len(labels) + 1))[: len(qs)]
        rng.shuffle(slots)
        for q, key in zip(qs, slots):
            if len(q["x"]) != len(labels) - 1:
                sys.exit(f"{path}: {concept}: need {len(labels) - 1} distractors: {q['q'][:60]!r}")
            bad = [v for v in [q["a"], *q["x"]] if not isinstance(v, (str, int, float))]
            if bad:
                # e.g. `x: [show flash: md5, ...]` parses "show flash: md5" as a mapping; quote it
                sys.exit(f"{path}: {concept}: choice is not text (quote it): {bad[0]!r} in {q['q'][:60]!r}")
            wrong = list(q["x"])
            rng.shuffle(wrong)
            k = labels.index(key)
            bodies = wrong[:k] + [q["a"]] + wrong[k:]
            out_q.append({
                "stem_md": q["q"].strip(),
                "explanation_md": f"Answer: {key}. " + q["why"].strip(),
                "choices": [{"label": l, "body_md": str(b).strip(), "is_correct": l == key}
                            for l, b in zip(labels, bodies)],
                "concepts": [concept] + [c for c in q.get("also", []) if c != concept],
                "primary_concept": concept,
                "difficulty": q["d"],
                "format": q["f"],
                "source": "ai_generated",
            })
    lessons = [{"concept": l["concept"], "body_md": l["body_md"].strip() + "\n"} for l in d["lessons"]]
    out = os.path.join(out_dir, os.path.splitext(os.path.basename(path))[0] + ".json")
    json.dump({"lessons": lessons, "questions": out_q}, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"{path} -> {out}: {len(lessons)} lessons, {len(out_q)} questions")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--out", default=None, help="output directory (default: next to each input)")
    ap.add_argument("--seed", default="20261128")
    ap.add_argument("--labels", default="ABCD")
    a = ap.parse_args()
    for f in a.files:
        out_dir = a.out or os.path.dirname(os.path.abspath(f))
        os.makedirs(out_dir, exist_ok=True)
        compile_file(f, out_dir, a.seed, a.labels)


main()
