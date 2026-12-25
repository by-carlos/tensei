# Contributing

Tensei is a Claude Code plugin: one output style, two small skills and the
documents around them. There is no application code to build, so most
contributions are edits to `output-styles/tensei.md`, a skill, or `docs/`.

The maintainer ([Carlos Eng](https://github.com/by-carlos)) reviews and merges
all pull requests.

## Where to file things

- **A bug or an idea about Tensei** -- open an issue here.
- **A problem with the catalog listing or the install command** -- open it in
  [`by-carlos/claude-plugins`](https://github.com/by-carlos/claude-plugins),
  which owns the catalog.

Open an issue before starting anything non-trivial. Typo fixes and other small
corrections can go straight to a pull request.

## What an issue needs

Use the issue form; it carries four sections, in this order: **In plain
terms** (what is wrong or wanted and why it matters, without file or issue
names), **Context** (what was observed, when, with file paths and command
output), **Options / proposed fix** (the candidate approaches, with a
recommendation and what you rejected), and **AI prompt** (a self-contained
brief a fresh session can act on cold). Use absolute dates -- "15 Aug 2026",
never "last Tuesday".

**This repository is public.** An issue body is published the moment it is
filed, and stays indexed even if it is edited or deleted afterwards. Scrub
before you file: no hostnames, LAN IPs, container names, personal filesystem
paths, email addresses, tokens, or raw log pastes.

## Workflow

1. **Fork** the repo and branch off `main` (`feat/…`, `fix/…`, `docs/…`).
2. **Commit** using [Conventional Commits](https://www.conventionalcommits.org/)
   (`feat:`, `fix:`, `docs:`, `chore:`, …), one logical change per commit.
3. **Add a changelog entry** under `## [Unreleased]` in `CHANGELOG.md` as part
   of the change. Never write a dated or versioned heading and never bump the
   version file. Right after a release there is no `## [Unreleased]` heading:
   add it above the newest version. CI (`tests/check-changelog.py`) fails a
   pull request that edits a released section, or changes a shipped path
   (`output-styles/`, `skills/`, `agents/`, `hooks/`, `references/`, the
   plugin manifest) with no new entry. A line `Changelog-override: <reason>` in the pull request
   description lets an intended exception through.
4. **Add an upgrade note** under `## [Unreleased]` in
   [`docs/upgrading.md`](docs/upgrading.md), **but only if your change touches
   something already on a user's machine** -- a skill name, the output style's
   name, or a path the plugin reads or removes.
5. **Open a pull request** against `main`. Never push directly to `main`.

`main` requires a pull request with passing `gitleaks` and `validate` checks
on an up-to-date branch. No approving review is required.

## Conventions that are easy to trip over

- **Keep `force-for-plugin: true`** in the style's frontmatter. Without it the
  plugin installs and does nothing.
- **Every line of the style costs every session.** It goes with every
  request. Prefer cutting to adding.
- **Never edit `references/plan-review-lenses.md` or `references/designs.md`.**
  Each is a byte-identical copy from `by-carlos/plan-staged-rollout`; change it
  upstream, then run `python tests/check-vendored.py --resync` on a branch.
- **The style cannot name a file by install path.** Anything it must read goes
  through a skill, which can use `${CLAUDE_PLUGIN_ROOT}`.

## Validation

`.github/workflows/ci.yml` runs on every pull request and on pushes to `main`:

- **gitleaks** scans the full history for secrets, with historical findings
  baselined in `.gitleaks-baseline.json`.
- **validate** runs `claude plugin validate .`, `tests/check-plugin.py` (the
  forced style, workflow YAML, and the lens-file route),
  `tests/check-vendored.py` (the vendored pins) and
  `tests/test-cache-status.py` (the keep-alive skill's cache script).

`.github/workflows/vendored-drift.yml` checks the vendored copies against
upstream daily.

Run the same locally before pushing:

```bash
claude plugin validate .
```

```bash
python tests/check-plugin.py
```

```bash
python tests/check-vendored.py
```

```bash
python tests/test-cache-status.py
```

## Development

Load the working tree straight into a session, from the repo root:

```bash
claude --plugin-dir .
```

The style applies from the first message of that session.

## Releases

Releases are the maintainer's call and land as one atomic change: bump
`version` in `.claude-plugin/plugin.json`, promote `## [Unreleased]` in
`CHANGELOG.md` and, when there is one, in `docs/upgrading.md`, tag `vx.y.z`,
and fast-forward `release` to that tag. `release-prepare.yml` and
`release-publish.yml` do this once the `RELEASE_TOKEN` secret exists. See
[`CLAUDE.md`](CLAUDE.md) § Releasing.

## Security

Do not report a security issue through a public issue or pull request. See
[SECURITY.md](SECURITY.md).
