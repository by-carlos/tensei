# Upgrading

What to do when a Tensei release changes something that already exists on
your machine.

**This is not the changelog.** [`../CHANGELOG.md`](../CHANGELOG.md) records
*what changed*; this file records *what you have to do about it*. Most
releases appear in the changelog and not here.

## How this file is kept

- **One file, newest-version-first sections.** Only versions that require
  user action get a section.
- **The note is written by the change, not by the release.** A pull request
  that renames a skill or the output style, or changes a path the plugin
  reads or removes, adds its section under `## [Unreleased]` in the same
  commit. The release then only promotes that heading to a dated version.
- **Every section states the same five things, in this order:** what changed
  on disk, what happens if you do nothing, the exact change, whether a skill
  can make it for you, and whether it is reversible.
- The bracketed headings mirror `CHANGELOG.md`'s shape but are not links.

## [0.7.0] - 2026-12-08

### Hooks you installed by hand now ship with the plugin

**What changed.** Four hooks and one script now come with the plugin. If you
copied earlier versions into your Claude folder yourself, you have them as
`hooks/cd-guard.sh`, `hooks/plain-dialog-guard.sh`, `hooks/lint-on-edit.sh`,
`hooks/return-to-main.sh` and `scripts/claude-cli.sh` under `~/.claude/`, with
the four hooks listed in `~/.claude/settings.json`.

**If you do nothing.** Each hook runs twice: your copy and the plugin's. A
refusal is reported twice, an edited file is linted twice, and your copies stop
getting fixes.

**The change.** Delete the four `settings.json` entries under `hooks` whose
command names one of those files, then delete the five files. The script is now
`scripts/claude-with-token` inside the plugin, so point anything that called
`claude-cli.sh` at it. If another tool installs the copies for you, remove them
there too, or it puts them back.

**A skill cannot make it for you.** Edit the file and delete the copies by
hand.

**Reversible.** Yes, if you keep a copy of the files and the `settings.json`
entries before deleting them.

## [0.4.0] - 2026-12-03

### Moving from `/daikenja:tensei` to this plugin

**What changed.** Tensei used to reach your machine as a copied file:
`/daikenja:tensei` wrote `~/.claude/daikenja/tensei.md` and
`~/.claude/daikenja/plan-review-lenses.md`, recorded
`~/.claude/daikenja/.tensei-manifest.json`, and added the line
`@~/.claude/daikenja/tensei.md` to `~/.claude/CLAUDE.md`. This plugin now
delivers the same rules as an output style that is on while the plugin is
enabled, and keeps the lens file inside the plugin.

**If you do nothing.** With the plugin enabled and the old copy still in
place, the rules load twice: once from the plugin, once from the import line.
The old copy also stops updating, so the two drift apart over time.

**The change.** Remove the three files and the import line:

- before, at the end of `~/.claude/CLAUDE.md`: `@~/.claude/daikenja/tensei.md`
- after: the line is gone, and so are the three files above.

**A skill can make it for you.** Run `/tensei:uninstall-legacy`. It
shows what it found, asks once, backs everything up under
`~/.claude/backups/tensei-<UTC timestamp>/`, then removes the copy. The
change takes effect from the next session. With several profiles (each
launched with its own `CLAUDE_CONFIG_DIR`), `~/.claude` above means that
profile's folder: run the skill once in each profile. If another tool regenerates your
`CLAUDE.md` and writes the line back, that tool's template needs the line
removed too.

**Reversible.** Yes: copy the files back from the backup folder, or disable
this plugin and re-run `/daikenja:tensei` while daikenja still ships it.
