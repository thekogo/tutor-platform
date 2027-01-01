"""Independent-verification helpers for authored Topic JSON.

  python3 scripts/content_verify_sets.py make  <out_dir> <topic.json>...   # key-free <NN>-questions.md per Topic
  python3 scripts/content_verify_sets.py check <out_dir> <topic.json>...   # compare <NN>-answers.json with the keys

Question ids are <NN>-<index> (0-based position in the compiled `questions` array).
Answers file: {"<NN>-<idx>": {"label": "B", "note": "..."}, ...}.
"""
import json, os, sys

mode, out, files = sys.argv[1], sys.argv[2], sys.argv[3:]
os.makedirs(out, exist_ok=True)
total = match = 0
for path in files:
    nn = os.path.basename(path)[:2]
    d = json.load(open(path, encoding="utf-8"))
    if mode == "make":
        lines = []
        for i, q in enumerate(d["questions"]):
            lines.append(f"### Q {nn}-{i:03d}\n\n{q['stem_md']}\n")
            lines += [f"- **{c['label']}.** {c['body_md']}" for c in q["choices"]]
            lines.append("\n---\n")
        open(os.path.join(out, f"{nn}-questions.md"), "w", encoding="utf-8").write("\n".join(lines))
        print(nn, len(d["questions"]))
        continue
    ap = os.path.join(out, f"{nn}-answers.json")
    if not os.path.exists(ap):
        print(nn, "NO ANSWERS"); continue
    ans = json.load(open(ap, encoding="utf-8"))
    for i, q in enumerate(d["questions"]):
        qid = f"{nn}-{i:03d}"
        key = next(c["label"] for c in q["choices"] if c["is_correct"])
        a = ans.get(qid, {})
        total += 1
        if a.get("label") == key:
            match += 1
        else:
            print(f"MISMATCH {qid} [{q['primary_concept']}] key={key} verifier={a.get('label')} note={a.get('note', '')[:200]}")
if mode == "check":
    print(f"{match}/{total} match")
