# AGENTS.md -- tensei

**Read [`CLAUDE.md`](CLAUDE.md). It is the single source of project context
and guardrails for this repository, and it applies to you in full.** Despite
the filename it is not Claude-specific.

This file exists so that agents and review tools which bootstrap from
`AGENTS.md` find that pointer. It is deliberately **not** a second copy: a
duplicated ruleset drifts.

## Non-negotiables, restated here so they cannot be missed

`CLAUDE.md` is authoritative where the two differ.

- **`main` is the working branch, `release` is what users get.** The catalog
  entry in `by-carlos/claude-plugins` points at `release`, which only ever
  advances by a fast-forward push of a peeled tag
  (`git push origin 'vx.y.z^{}:refs/heads/release'`).
- **Never push directly to `main`, and never merge unilaterally.** Work on a
  branch, open a PR, propose the merge and wait for the maintainer's OK.
- **Both branches are protected by rulesets** (`main`: pull request, 0
  required approvals, `gitleaks` and `validate` must pass; `release`: no
  force-push or deletion, updates by `@by-carlos` only). Do not attempt to
  relax either from an agent session.
- **`output-styles/tensei.md` must keep `force-for-plugin: true`.**
- **`references/plan-review-lenses.md` and `references/designs.md` are
  vendored byte-identical** from `by-carlos/plan-staged-rollout`. Never edit
  them here.
- **Never move `release` without bumping `version` in
  `.claude-plugin/plugin.json`.** An unbumped fast-forward ships nothing and
  fails silently.
- **Rollback is forward-only.** Never point `release` at an older commit.
- **Changelog and upgrade notes as-you-go, under `## [Unreleased]`.**
- **File issues through `plan-staged-rollout:create-issue`**, after reading
  `.claude/reference/github-issues.md`. Default to suggesting.
