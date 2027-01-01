"""Check the MBA brief's per-Concept Question mix in authored YAML files.

Usage: python3 content/mba/check_mix.py content/mba/authored/<NN>-<topic>.yaml...
Rules (see authoring-brief.md "Per Concept"): <= 3 concept-check; >= 3 case-decision + framework-application,
of which >= 2 case-decision; >= 4 calculation for quantitative Concepts; >= 3 formats; no d3 concept-check
or framework-application. Exit code 1 if any rule fails.
"""
import sys
from collections import Counter, defaultdict

import yaml

QUANT_TOPICS = {"quant-analytics", "economics", "financial-accounting", "managerial-accounting", "corporate-finance", "operations"}
QUANT_CONCEPTS = {"business-math-toolkit", "pricing-strategy", "customer-lifetime-value", "digital-marketing",
                  "unit-economics", "venture-financing", "people-analytics", "financial-model"}

graph = yaml.safe_load(open("content/mba/graph.yaml", encoding="utf-8"))
topic_of = {c["id"]: c["topic"] for c in graph["concepts"]}
bad = False
for path in sys.argv[1:]:
    qs = yaml.safe_load(open(path, encoding="utf-8"))["questions"]
    by = defaultdict(list)
    for i, q in enumerate(qs):
        by[q["c"]].append((i, q))
    print(path)
    for c, items in by.items():
        f = Counter(q["f"] for _, q in items)
        quant = topic_of.get(c) in QUANT_TOPICS or c in QUANT_CONCEPTS
        probs = []
        if f["concept-check"] > 3: probs.append(f"concept-check {f['concept-check']} > 3")
        if f["case-decision"] + f["framework-application"] < 3: probs.append("case+framework < 3")
        if f["case-decision"] < 2: probs.append(f"case-decision {f['case-decision']} < 2")
        if quant and f["calculation"] < 4: probs.append(f"calculation {f['calculation']} < 4")
        if len(f) < 3: probs.append("< 3 formats")
        d3 = [i for i, q in items if q["d"] == 3 and q["f"] in ("concept-check", "framework-application")]
        if d3: probs.append(f"d3 recall/framework at q{d3}")
        bad |= bool(probs)
        print(f"  {c}: {dict(f)}" + ("  <-- " + "; ".join(probs) if probs else ""))
sys.exit(1 if bad else 0)
