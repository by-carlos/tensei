---
name: uninstall-legacy
description: 'Removes the old copy-based Tensei install (~/.claude/daikenja/tensei.md, plan-review-lenses.md, .tensei-manifest.json and the @~/.claude/daikenja/tensei.md import line in ~/.claude/CLAUDE.md), backing everything up first, so the rules do not load twice once this plugin is enabled.'
metadata:
  owner: Carlos
  version: 3
  writes: removes ~/.claude/daikenja/tensei.md, ~/.claude/daikenja/plan-review-lenses.md, ~/.claude/daikenja/.tensei-manifest.json and the import line in ~/.claude/CLAUDE.md; backups under ~/.claude/backups/tensei-<UTC timestamp>/
disable-model-invocation: true
---

# Uninstall the legacy Tensei copy

Before this plugin existed, Tensei reached a machine as a copied file:
`/daikenja:tensei` wrote `~/.claude/daikenja/tensei.md` and its companion
`plan-review-lenses.md`, recorded a `.tensei-manifest.json`, and appended a
`@~/.claude/daikenja/tensei.md` import line to `~/.claude/CLAUDE.md`. This
plugin now delivers the same rules as an output style. With both in place the
rules load twice, and the copy never updates. This skill removes the copy and
nothing else.

**Slash-only, on purpose.** It removes files from the user's home directory
and edits the `CLAUDE.md` that governs every session on the machine. Nothing
should make it fire by itself; the user runs
`/tensei:uninstall-legacy` when they mean to.
`disable-model-invocation: true` enforces that.

## Step 0: the environment gate

Try to list `~/.claude/` (the real OS home directory, not the project working
tree) and confirm it looks like a live Claude Code install: at least one of
`~/.claude/settings.json`, `~/.claude/CLAUDE.md` or `~/.claude/plugins/`
exists there.

- **It resolves and at least one marker exists.** Proceed.
- **It does not resolve, is empty, or none of the markers exist.** Stop and
  say:

  ```
  This session has no persistent home directory with a Claude Code install in
  it, so there is no old Tensei copy to remove. Nothing was changed.
  ```

## Step 1: read what is there

Before asking anything, check each of these and note what you find:

- `~/.claude/daikenja/tensei.md`: present or absent.
- `~/.claude/daikenja/plan-review-lenses.md`: present or absent.
- `~/.claude/daikenja/.tensei-manifest.json`: present or absent. Its content
  is not needed; a manifest that will not parse is removed like any other.
- `~/.claude/CLAUDE.md`: read it if present and count the lines that read
  exactly `@~/.claude/daikenja/tensei.md` (compare after stripping the line
  ending and surrounding whitespace, anywhere in the file, not only at the
  end: another installer may have placed it inside a slot of its own).
  A file that will not read as UTF-8 text stops the run: report it, change
  nothing, and never guess where the line is.

**Nothing found** (no file and no import line): one line, "No old Tensei copy
on this machine -- nothing to remove.", and stop. No gate, no backup.

## Step 2: report and ask

One short report, then one closed question (`AskUserQuestion`, header
`Uninstall?`):

- which of the three files exist and will be removed;
- how many import lines `CLAUDE.md` has and that each will be removed;
- that everything is backed up first, and where;
- whether this plugin's style is in place to take over. Say whether the
  current session follows Tensei's format (it is loaded either way, from the
  old import or from the plugin), and say plainly that once the copy is gone,
  only the plugin delivers the rules: if the plugin is disabled, Tensei stops
  applying.

Options: **Remove the old copy (Recommended)** / **Not now**. "Not now" writes
nothing and closes in one line.

## Step 3: back up, then remove

1. **Back up first**, before anything is removed. Create
   `~/.claude/backups/tensei-<UTC timestamp>/` and copy into it every file
   about to be removed, under its own name, plus `~/.claude/CLAUDE.md` when an
   import line is about to be taken out. If any copy fails, stop and remove
   nothing.
2. **Remove the import line.** Delete every line that reads exactly
   `@~/.claude/daikenja/tensei.md` (same comparison as Step 1). Keep the
   file's existing line ending (CRLF stays CRLF), touch no other line, and
   end the file with one newline. The line goes whoever added it: the old
   manifest's `import_line_added_by_skill` no longer decides, because the
   plugin now carries the same rules and a leftover line would load them
   twice.
3. **Remove the files**: `tensei.md`, `plan-review-lenses.md` and
   `.tensei-manifest.json` under `~/.claude/daikenja/`. Leave the
   `~/.claude/daikenja/` folder itself and anything else in it alone: it also
   holds the daikenja plugin's own configuration.

Close with one report: what was removed, where the backup is, and that the
change takes effect from the **next** session, because this one already
loaded the old file.

## Coexisting with other installers of `CLAUDE.md`

Other tooling may own and regenerate `~/.claude/CLAUDE.md` from a skeleton
and keep a slot for the import line. If it writes the line back on its next
run, the rules load twice again. Say so in the closing report when the line
sat inside a recognisable installer slot (a comment marker around it), and
name the fix: that installer's template should drop the line. This skill never
edits another installer's template, manifest or reference files.

## Failure cases

| Situation | What to do |
|---|---|
| No persistent `~/.claude` (Step 0) | **Stop.** Nothing changed. Never write into the project tree instead. |
| Nothing to remove | One line, no gate, no backup. |
| `~/.claude/CLAUDE.md` will not read as UTF-8 text | **Stop.** Report it; remove nothing. |
| A backup copy fails | **Stop** before removing anything; name the file that could not be copied. |
| The user declines the gate | Write nothing, say so in one line, close. Not a failure. |
| The import line is present but no Tensei file is | Remove the line anyway (backed up): it imports nothing and fails silently. |
| `.tensei-manifest.json` will not parse | Back it up and remove it like the others; its content is not used. |
