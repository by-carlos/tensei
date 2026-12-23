#!/usr/bin/env python3
"""Checks the invariants this plugin depends on that `claude plugin validate`
does not cover. Run in CI (ci.yml, `validate` job) and by hand; exits 1 on the
first failure, naming it.

(a) The output style forces itself on: `output-styles/tensei.md` has YAML
    frontmatter with `force-for-plugin: true`. Without it the plugin installs
    and does nothing, and nothing else would notice.
(b) Every workflow under .github/workflows/ parses as YAML.
(c) The style reaches its lens file through the skill, not a home-directory
    path: it names `tensei:plan-review-lenses`, that skill exists,
    and the file the skill reads exists.
(d) The style shows the exact "Your turn" line for a waiting terminal tab. The
    desktop app opens the tab only from a `#terminal/<tab_id>` link.

Needs PyYAML.
"""

import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
STYLE = ROOT / "output-styles" / "tensei.md"
LENS_SKILL = ROOT / "skills" / "plan-review-lenses" / "SKILL.md"
LENS_FILE = ROOT / "references" / "plan-review-lenses.md"


def fail(check, detail):
    print(f"check-plugin: FAIL {check}: {detail}")
    sys.exit(1)


def frontmatter(path):
    text = path.read_text(encoding="utf-8")
    if not text.startswith("---\n"):
        fail("frontmatter", f"{path.relative_to(ROOT)} has no YAML frontmatter")
    end = text.find("\n---\n", 4)
    if end == -1:
        fail("frontmatter", f"{path.relative_to(ROOT)} frontmatter is not closed")
    return yaml.safe_load(text[4:end]) or {}, text[end + 5 :]


def main():
    meta, body = frontmatter(STYLE)
    if meta.get("force-for-plugin") is not True:
        fail("a: force-for-plugin", "output-styles/tensei.md must set force-for-plugin: true")

    for wf in sorted((ROOT / ".github" / "workflows").glob("*.yml")):
        try:
            yaml.safe_load(wf.read_text(encoding="utf-8"))
        except yaml.YAMLError as exc:
            fail("b: workflow YAML", f"{wf.relative_to(ROOT)}: {exc}")

    if "tensei:plan-review-lenses" not in body:
        fail("c: lens reference", "the style does not name the plan-review-lenses skill")
    if "~/.claude/daikenja/plan-review-lenses.md" in body:
        fail("c: lens reference", "the style still names the old home-directory lens path")
    if not LENS_SKILL.is_file():
        fail("c: lens reference", f"{LENS_SKILL.relative_to(ROOT)} is missing")
    if not LENS_FILE.is_file():
        fail("c: lens reference", f"{LENS_FILE.relative_to(ROOT)} is missing")

    if "👉 **Your turn:** <what to type> in **[<tab title>](#terminal/<tab_id>)**" not in body:
        fail("d: your turn", "the style does not show the terminal tab link line")

    print("check-plugin: all invariants hold")


if __name__ == "__main__":
    main()
