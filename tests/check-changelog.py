#!/usr/bin/env python3
"""Checks a pull request's CHANGELOG.md against its base. Run in CI (ci.yml,
`validate` job, pull requests only) and by hand; exits 1 naming each failure.

A release pull request -- one that changes `version` in
.claude-plugin/plugin.json -- is exempt: renaming `## [Unreleased]` and
adding a link line is its job. Every other pull request must:

(a) leave every released section (`## [x.y.z] ...`) exactly as it is on the
    base. This catches an entry that lands in a released section, which is
    what a squash merge does to a branch opened before a release renamed
    `## [Unreleased]` underneath it.
(b) add or change an entry under `## [Unreleased]` when it changes a path
    that ships to users (SHIPPED below).

A pull request that has to break a rule on purpose -- correcting an entry
in a released section, or a shipped change with nothing for users to read --
puts a line `Changelog-override: <reason>` in its description. CI passes the
description in CHANGELOG_OVERRIDE_TEXT; the failures are then printed as
overridden and the check passes.

Usage: check-changelog.py [--base <ref>]
The base defaults to origin/$GITHUB_BASE_REF, else origin/main; the
comparison is against its merge base with HEAD. Needs full history
(actions/checkout with fetch-depth: 0). Standard library only.
"""

import argparse
import json
import os
import re
import subprocess
import sys
from pathlib import Path

CHANGELOG = "CHANGELOG.md"
PLUGIN = ".claude-plugin/plugin.json"
SHIPPED = (
    "output-styles/",
    "skills/",
    "references/",
    "commands/",
    "agents/",
    "hooks/",
    PLUGIN,
)
ROOT = Path(__file__).resolve().parent.parent
HEADING = re.compile(r"^## \[([^\]]+)\]", re.MULTILINE)
OVERRIDE = re.compile(r"^Changelog-override:[ \t]*(\S.*)$", re.MULTILINE)


def git(*args):
    return subprocess.run(
        ["git", "-C", str(ROOT), *args], check=True, capture_output=True, text=True
    ).stdout


def show(ref, path):
    try:
        return git("show", f"{ref}:{path}")
    except subprocess.CalledProcessError:
        return ""


def sections(text):
    """Map each `## [name]` heading to the text up to the next one."""
    marks = list(HEADING.finditer(text))
    out = {}
    for i, m in enumerate(marks):
        end = marks[i + 1].start() if i + 1 < len(marks) else len(text)
        out[m.group(1)] = text[m.end() : end]
    return out


def version(text):
    try:
        return json.loads(text).get("version")
    except ValueError:
        return None


def main():
    ap = argparse.ArgumentParser()
    default = "origin/" + (os.environ.get("GITHUB_BASE_REF") or "main")
    ap.add_argument("--base", default=default)
    ap.add_argument("--head", default="HEAD")
    a = ap.parse_args()

    base = git("merge-base", a.base, a.head).strip()
    head = a.head

    if version(show(base, PLUGIN)) != version(show(head, PLUGIN)):
        print("check-changelog: release pull request, skipped")
        return 0

    changed = git("diff", "--name-only", base, head).split()
    old, new = sections(show(base, CHANGELOG)), sections(show(head, CHANGELOG))
    failures = []

    for name in sorted((set(old) | set(new)) - {"Unreleased"}):
        if old.get(name) != new.get(name):
            failures.append(
                f"released section [{name}] differs from the base; new "
                "entries go under ## [Unreleased] (a release removes that "
                "heading: add it back above the newest version)"
            )

    shipped = [p for p in changed if p.startswith(SHIPPED)]
    if shipped and old.get("Unreleased", "").strip() == new.get(
        "Unreleased", ""
    ).strip():
        failures.append(
            "shipped paths changed with no entry under ## [Unreleased]: "
            + ", ".join(shipped)
        )

    override = OVERRIDE.search(os.environ.get("CHANGELOG_OVERRIDE_TEXT", ""))
    for f in failures:
        print(f"check-changelog: {'OVERRIDDEN' if override else 'FAIL'} {f}")
    if failures and override:
        print(f"check-changelog: override reason: {override.group(1).strip()}")
        return 0
    if failures:
        return 1
    print("check-changelog: changelog matches the change")
    return 0


if __name__ == "__main__":
    sys.exit(main())
