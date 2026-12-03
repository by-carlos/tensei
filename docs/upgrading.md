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
