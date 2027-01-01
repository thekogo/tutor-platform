"""Report answer-length cues in a compiled Topic JSON.

Per Concept: how often the correct answer is the longest / shortest choice (flag > 34%).
Per Question: the correct answer's length divided by the mean distractor length (flag > MAX_RATIO,
default 1.5), because a much longer correct answer gives the key away even when it is not always
the longest.

Usage: python3 scripts/content_length_bias.py <topic.json>... [--max-ratio 1.5]
Exit code 1 if anything is flagged.
"""
import json
import sys
from collections import defaultdict

args = sys.argv[1:]
max_ratio = 1.5
if "--max-ratio" in args:
    i = args.index("--max-ratio")
    max_ratio = float(args[i + 1])
    del args[i:i + 2]

flagged = False
for path in args:
    d = json.load(open(path, encoding="utf-8"))
    stats = defaultdict(lambda: [0, 0, 0])  # n, longest, shortest
    long_ratio = []
    for idx, q in enumerate(d["questions"]):
        lens = [len(c["body_md"]) for c in q["choices"]]
        k = next(i for i, c in enumerate(q["choices"]) if c["is_correct"])
        s = stats[q["primary_concept"]]
        s[0] += 1
        s[1] += lens[k] == max(lens) and lens.count(max(lens)) == 1
        s[2] += lens[k] == min(lens) and lens.count(min(lens)) == 1
        others = [n for i, n in enumerate(lens) if i != k]
        ratio = lens[k] / (sum(others) / len(others))
        if ratio > max_ratio:
            long_ratio.append((idx, q["primary_concept"], ratio, q["stem_md"].strip().splitlines()[0][:60]))
    tot = [sum(v[i] for v in stats.values()) for i in range(3)]
    print(f"{path}: correct is longest {tot[1]}/{tot[0]} ({100 * tot[1] // max(tot[0], 1)}%), shortest {tot[2]}/{tot[0]}")
    for c, (n, lo, sh) in stats.items():
        flag = "  <-- too often longest" if lo / n > 0.34 else ""
        flagged |= bool(flag)
        print(f"  {c}: longest {lo}/{n}, shortest {sh}/{n}{flag}")
    if long_ratio:
        flagged = True
        print(f"  correct answer > {max_ratio}x the mean distractor length:")
        for idx, c, r, stem in long_ratio:
            print(f"    q{idx} [{c}] {r:.2f}x  {stem}")
sys.exit(1 if flagged else 0)
