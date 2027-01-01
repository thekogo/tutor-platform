"""Put Visualizations into Lessons (docs/visualizations.md).

A Lesson source marks the place with a line of its own:

    {{visualization: <slug>}}

expand() replaces it with a fenced ```visualization block holding
content/<course>/visualizations/<slug>.yaml as one line of JSON, without `cases`.

Usage: python3 scripts/visualizations.py content/<course>/lessons/<concept>.md...
       prints each expanded Lesson; fails on an unknown slug.
The shape and the expected cases are checked by `pnpm test` in frontend/, not here.
"""
import json
import os
import re
import sys

import yaml

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MARKER = re.compile(r"^\{\{visualization:\s*([a-z0-9-]+)\s*\}\}[ \t]*$", re.M)


class Yaml12Loader(yaml.SafeLoader):
    """Reads scalars as YAML 1.2, like the checks in frontend/ do. PyYAML's 1.1 rules turn
    `yes` and `on` into booleans and `12:30` into a number."""


Yaml12Loader.yaml_implicit_resolvers = {}
for tag, pattern, first in (
    ("bool", r"true|True|TRUE|false|False|FALSE", "tTfF"),
    ("null", r"~|null|Null|NULL|", ["~", "n", "N", ""]),
    ("int", r"[-+]?[0-9]+", "-+0123456789"),
    ("float", r"[-+]?(\.[0-9]+|[0-9]+(\.[0-9]*)?)([eE][-+]?[0-9]+)?", "-+.0123456789"),
):
    Yaml12Loader.add_implicit_resolver(f"tag:yaml.org,2002:{tag}", re.compile(rf"^(?:{pattern})$"), list(first))
Yaml12Loader.add_constructor("tag:yaml.org,2002:int", lambda loader, node: int(loader.construct_scalar(node)))
Yaml12Loader.add_constructor("tag:yaml.org,2002:float", lambda loader, node: float(loader.construct_scalar(node)))


def block(course, slug):
    path = f"{REPO}/content/{course}/visualizations/{slug}.yaml"
    if not os.path.exists(path):
        raise ValueError(f"no such Visualization: {os.path.relpath(path, REPO)}")
    with open(path, encoding="utf-8") as f:
        v = yaml.load(f, Loader=Yaml12Loader)  # noqa: S506 (a SafeLoader)
    v.pop("cases", None)
    return "```visualization\n" + json.dumps(v, ensure_ascii=False, separators=(",", ":")) + "\n```"


def expand(course, body_md):
    for line in body_md.split("\n"):
        if re.search(r"\{\{\s*visualization\b", line) and not MARKER.match(line):
            raise ValueError(f"bad marker, want {{{{visualization: <slug>}}}} alone on its line: {line.strip()}")
    return MARKER.sub(lambda m: block(course, m.group(1)), body_md)


if __name__ == "__main__":
    for path in sys.argv[1:]:
        course = os.path.basename(os.path.dirname(os.path.dirname(os.path.abspath(path))))
        try:
            with open(path, encoding="utf-8") as f:
                print(expand(course, f.read()))
        except ValueError as e:
            sys.exit(f"{path}: {e}")
