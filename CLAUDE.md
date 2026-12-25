# CLAUDE.md -- tensei

Instructions for Claude Code and other agents working in this repo.

This repo ships **Tensei**, the Daikenja way of working, as a Claude Code
plugin named `tensei`. The rule text is an output style
(`output-styles/tensei.md`) with `force-for-plugin: true`, so it applies to
every session while the plugin is enabled and updates with the plugin. It was
extracted from `by-carlos/daikenja` with its git history; `#N` in commits from
before the split means `by-carlos/daikenja#N`.

## Git and merge conventions

- **Merge strategy:** default to **squash merge** for pull requests, unless a
  workflow in this repo specifies otherwise, or the maintainer asks for a
  different one.
- **Branch cleanup:** delete a branch after it is merged.
- **Never push directly to `main`.** Work on a branch off `main` and open a PR.
- **Merging is never unilateral.** Propose the merge and wait for the
  maintainer's explicit OK.
- **A branch that sat while other PRs landed is rebuilt, not merged.** Before
  resolving any conflict, `git fetch origin` and read what actually landed on
  `main`. If more than one PR landed, branch off current `main`, re-apply the
  work, open a fresh PR and close the stale one as superseded.

## Releasing

- **Never move `release` without bumping `version` in
  `.claude-plugin/plugin.json`.** Claude Code decides whether to update an
  installed plugin by comparing version strings -- if two refs resolve to the
  same version, it skips the update. An unbumped fast-forward therefore ships
  nothing and **fails silently**, which is worse than not shipping at all.
- **Rollback is forward-only.** To undo a released change: revert it on `main`
  as a normal commit, bump the patch version, tag, release, and fast-forward
  `release` onto it. **Never** point `release` at an older commit and never
  force-push it -- consumers already on the newer version string would not
  downgrade, and the branch would no longer match any released tag.
- **Changelog as-you-go, under `## [Unreleased]`.** Add entries to
  `CHANGELOG.md` under an `## [Unreleased]` heading as changes land. Never
  write a dated/versioned heading or bump the version file mid-batch -- that
  recreates version drift. A release removes the heading, so the first change
  after one adds it back above the newest version; never append to the top
  versioned section. `tests/check-changelog.py` (in the `validate` check)
  fails a non-release pull request that edits a released section or changes
  a shipped path without a new `[Unreleased]` entry; `Changelog-override:
  <reason>` in the pull request description lets an intended exception
  through.
- **Optional codename, hand-added per release.** After `release-prepare.yml`
  dates a section, a `**Codename:** <name>` line may be added as the first
  line of that section's body, before merging the release PR.
  `release-publish.yml` strips it from the release notes and folds it into
  the release title as `vX.Y.Z (<name>)`. The tag, the heading and
  `plugin.json` stay plain semver.
- **Upgrade notes as-you-go too, in `docs/upgrading.md`.** A change that
  touches something already on a user's disk -- a skill name, the output
  style's name, any path the plugin reads -- adds its section under that
  file's own `## [Unreleased]` heading in the same commit. Most changes add
  nothing, and that is the normal case. The release **promotes** the heading;
  it never writes the note.
- **A release is one atomic change**, done all together (own commit/PR):
  1. Bump `version` in `.claude-plugin/plugin.json` (semver).
  2. Rename `## [Unreleased]` to `## [x.y.z] - YYYY-MM-DD` and add the
     `[x.y.z]: https://github.com/by-carlos/tensei/releases/tag/vx.y.z`
     link at the bottom.
  3. **If `docs/upgrading.md` has an `## [Unreleased]` heading**, rename it the
     same way. No link line. Usually there is no such heading and this step
     does nothing.
  4. Tag `vx.y.z` (annotated) and cut the matching GitHub release, with the
     release notes body set to that version's `CHANGELOG.md` entry content
     plus a link back to the file for full history.
  5. Fast-forward the `release` branch to that tag and push it. Tags are
     annotated, so pushing the tag name directly
     (`git push origin vx.y.z:release`) asks GitHub to point a branch at a tag
     object and is rejected with `remote: fatal error in commit_refs`. Peel it
     to the commit first, and name the destination in full:
     `git push origin 'vx.y.z^{}:refs/heads/release'` (the quotes are
     required in PowerShell). With a bare `release`, git can only expand the
     name when the branch already exists on the remote, so the first release
     could not create it. The tag must be in the local clone: after the
     workflow tagged on GitHub, `git fetch origin --tags` first. This is the
     actual distribution step: the catalog entry in `by-carlos/claude-plugins`
     points at `release`.
- **Semver:** a `feat` in the batch means a **minor** bump; only
  `fix`/`docs`/`chore` means a **patch**. Pre-1.0, breaking changes go in a
  minor.
- **Tag per released version.** The versions before the split (0.1.0 to
  0.3.1, listed in `CHANGELOG.md`) were shipped inside daikenja releases and
  have **no tags here**. The first tag is the first release from this repo.
- **Only one release PR is open at a time.** Running `release-prepare.yml` again
  opens a fresh one from current `main`, then closes the older one and deletes
  its branch, so a hand-added codename has to be added again.
- **The five steps above run as two GitHub Actions workflows**:
  `.github/workflows/release-prepare.yml` (`workflow_dispatch`, an optional
  `bump` input) does steps 1-3 and opens a PR against `main`;
  `.github/workflows/release-publish.yml` (on a push to `main` that changes
  `.claude-plugin/plugin.json`, gated on the plugin version having changed)
  does steps 4-5 once that PR merges. Both need
  the `RELEASE_TOKEN` secret of the `publishing` environment, which only a run
  on `main` started by `by-carlos` can read; never store it as a repository
  secret, where a workflow on any branch could. The default `GITHUB_TOKEN` cannot
  update `release` under the `release updates` ruleset, and a pull request it
  opens can never trigger `ci.yml`'s required checks. `RELEASE_TOKEN` needs
  `contents: write` and `pull_requests: write`, plus a place in the
  `release updates` bypass list if it belongs to a GitHub App rather than the
  maintainer's own account. Creating it is a repository-settings change, so
  it is the maintainer's to do by hand; until it exists, the manual steps
  above are the only path.

## Distribution and branch protection

- **`main` is the working branch, `release` is what users get.** `release`
  only ever advances by the fast-forward push in step 5. A merge to `main`
  never reaches installers on its own. `release` does not exist until the
  first release creates it.
- **Both branches are protected on GitHub by rulesets**, and this section
  describes what they actually enforce:
  - `main protection` (the default branch): changes go through a pull request
    with **0 required approvals** and no code-owner review; the `gitleaks`
    and `validate` checks must pass on an up-to-date branch; deletion and
    non-fast-forward pushes are blocked. Repository admins can bypass it.
  - `release integrity` (`refs/heads/release`): non-fast-forward pushes and
    deletion are blocked, with no bypass.
  - `release updates` (`refs/heads/release`): updates are restricted, with a
    bypass for `@by-carlos` only.
- Do not attempt to relax either from an agent session -- that is a settings
  change outside this repo's working tree and needs the maintainer's explicit
  sign-off.

## Capturing follow-up work (GitHub issues)

Follow-up work goes to this repo's GitHub issues
(`by-carlos/tensei`), filed through `plan-staged-rollout:create-issue`.
**Before opening one, read `.claude/reference/github-issues.md`** -- it holds
the public-repo scrub list, the show-before-filing gate and the date rule.

- **Board:** the shared **"Claude Stuff"** project (project 3), priority
  scale **P0-P4**. It is shared across every Claude plugin repo, so filter by
  the Repository field before concluding anything about what is open here.
- **Default to suggesting.** Name the follow-up in one line and offer it as
  Tensei's follow-up rule says; file an issue once the maintainer agrees.

## Repo conventions

- **Decisions in force live in [`DECISIONS.md`](DECISIONS.md).** Read the area
  covering a path before changing it, and add or edit an entry in the same
  pull request when a change settles something future work must respect.
- **The rule text is `output-styles/tensei.md`.** Its frontmatter must keep
  `force-for-plugin: true`; `tests/check-plugin.py` fails CI without it. The
  body is plain Markdown that goes with every request, so every added line
  costs every session: keep it lean.
- **An output style cannot name a file by the plugin's install path.** The
  docs document `${CLAUDE_PLUGIN_ROOT}` only in skill, command and agent
  bodies. So the style reaches the lens file through the
  `plan-review-lenses` skill, which can. Never point the style at a
  home-directory copy again.
- **`references/plan-review-lenses.md` and `references/designs.md` are
  byte-identical copies** of `plan-review.md` and `designs.md` in
  `skills/staged-rollout/references/` of `by-carlos/plan-staged-rollout`,
  pinned in `tests/vendored.json`. Never edit them here; re-sync them with
  `python tests/check-vendored.py --resync`. `ci.yml` checks the pins on every
  push, and `vendored-drift.yml` checks upstream daily.
- **Hook and script names say what they do:**
  - `guard-<what it refuses>`: runs before a tool call and can block it.
  - `check-<what>`: runs after a tool call.
  - `session-<event>-<what>`: runs on a session lifecycle event.
  - Anything else: the tool wrapped, plus what it adds (`claude-with-token`).

  Hook scripts take no file extension, and each is wired in `hooks/hooks.json`
  through `hooks/run-hook.cmd`.
- **Three file-location categories:**
  - **`output-styles/`, `skills/`, `agents/`, `hooks/` and `references/` ship
    to users** and Claude Code loads them. `scripts/claude-with-token` ships
    too; the other files in `scripts/` are release tooling. Never put
    contributor-facing instructions in what ships.
  - **`docs/` ships but is not loaded**; it is for people reading the repo.
  - **`.claude/` is for people working on this repo** and ships nothing.
- **User docs move with the change.** The README is a landing page; the
  detail lives in `docs/guide.md`. A change to anything a user sees updates
  that page in the same PR.
