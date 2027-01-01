"""Submit recorded independent-verifier answers for a Course's Draft Questions via MCP.

Usage: COURSE=<slug> python3 scripts/content_submit_verifications.py <answers_dir> <topic.json>... [--dry-run]

The verifiers answered key-free question sets made by scripts/content_verify_sets.py, so their
answers are keyed by local ids <NN>-<index>. This script lists the Course's Draft Questions
(list_questions_for_verification, no keys), matches each to its local id by a hash of the stem and
choice texts, and submits the verifier's label with submit_verification. The author's answer key is
never used: the topic JSON is read only for its stems and choice texts.

Env: MCP_URL, MCP_TOKEN (as for scripts/mcp_call.py).
"""
import hashlib
import json
import os
import subprocess
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COURSE = os.environ.get("COURSE") or sys.exit("set COURSE")


def mcp(tool, args):
    r = subprocess.run(["python3", f"{REPO}/scripts/mcp_call.py", tool, "-"], input=json.dumps(args, ensure_ascii=False),
                       capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"{tool} failed: {r.stdout}{r.stderr}")
    return json.loads(r.stdout)


def fingerprint(stem, choices):
    text = stem.strip() + "\x1e" + "\x1f".join(f"{c['label']}\x1d{c['body_md'].strip()}" for c in choices)
    return hashlib.sha256(text.encode()).hexdigest()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    dry = "--dry-run" in sys.argv
    answers_dir, files = args[0], args[1:]
    local = {}  # fingerprint -> (local id, answer)
    for path in files:
        nn = os.path.basename(path)[:2]
        ans = json.load(open(os.path.join(answers_dir, f"{nn}-answers.json"), encoding="utf-8"))
        for i, q in enumerate(json.load(open(path, encoding="utf-8"))["questions"]):
            qid = f"{nn}-{i:03d}"
            if qid not in ans:
                sys.exit(f"no verifier answer for {qid}")
            local[fingerprint(q["stem_md"], q["choices"])] = (qid, ans[qid])
    seen, stats = set(), {"matched": 0, "mismatched": 0, "unknown": 0}
    while True:
        items = [it for it in mcp("list_questions_for_verification", {"course": COURSE, "limit": 200})["questions"]
                 if it["id"] not in seen]
        if not items:
            break
        for it in items:
            seen.add(it["id"])
            hit = local.get(fingerprint(it["stem_md"], it["choices"]))
            if not hit:
                stats["unknown"] += 1
                print(f"UNKNOWN draft {it['id']}: {it['stem_md'][:60]!r}")
                continue
            qid, a = hit
            if dry:
                stats["matched"] += 1
                continue
            res = mcp("submit_verification", {"question_id": it["id"], "chosen_label": a["label"],
                                              "note": f"{qid}: {a.get('note', '')}"[:500]})
            ok = res.get("matched", res.get("match"))
            stats["matched" if ok else "mismatched"] += 1
            if not ok:
                print(f"MISMATCH {qid} -> {it['id']}: {res}")
        if dry:
            break
    print(("dry run: " if dry else "") + json.dumps(stats))


main()
