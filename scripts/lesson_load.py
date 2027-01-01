"""Load single Lessons kept in git as Markdown, with their Visualizations.

Usage: python3 scripts/lesson_load.py content/<course>/lessons/<concept>.md... [--write]

Without --write, only checks that the Lessons expand. Lessons are upserted, so re-running is safe.
Deploy the frontend first if a Lesson uses a Visualization type that production does not know yet.
"""
import json
import os
import subprocess
import sys

from visualizations import REPO, expand


def main():
    files = [a for a in sys.argv[1:] if not a.startswith("--")]
    if not files:
        sys.exit(__doc__)
    lessons = []
    for f in files:
        folder, name = os.path.split(os.path.abspath(f))
        course = os.path.basename(os.path.dirname(folder))
        with open(f, encoding="utf-8") as fh:
            try:
                body = expand(course, fh.read())
            except ValueError as e:
                sys.exit(f"{f}: {e}")
        lessons.append({"course": course, "concept": os.path.splitext(name)[0], "body_md": body})
    for l in lessons:
        size = f"{l['course']}/{l['concept']}: {len(l['body_md'])} characters"
        if "--write" not in sys.argv:
            print(f"ok {size} (not written)")
            continue
        r = subprocess.run([sys.executable, f"{REPO}/scripts/mcp_call.py", "upsert_lesson", "-"],
                           input=json.dumps(l, ensure_ascii=False), capture_output=True, text=True, cwd=REPO)
        if r.returncode:
            sys.exit(f"upsert_lesson failed: {r.stdout}{r.stderr}")
        print(f"wrote {size}")


if __name__ == "__main__":
    main()
