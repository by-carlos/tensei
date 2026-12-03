---
name: uninstall-legacy
description: 'Removes the old copy-based Tensei install from the active profile''s Claude home ($CLAUDE_CONFIG_DIR, or ~/.claude): daikenja/tensei.md, plan-review-lenses.md, .tensei-manifest.json and the tensei.md import line in its CLAUDE.md, backing everything up first, so the rules do not load twice once this plugin is enabled.'
metadata:
  owner: Carlos
  version: 4
  writes: removes <home>/daikenja/tensei.md, <home>/daikenja/plan-review-lenses.md, <home>/daikenja/.tensei-manifest.json and the import line in <home>/CLAUDE.md, where <home> is $CLAUDE_CONFIG_DIR when set and ~/.claude otherwise; backups under <home>/backups/tensei-<UTC timestamp>/
disable-model-invocation: true
---

# Uninstall the legacy Tensei copy

Before this plugin existed, Tensei reached a machine as a copied file:
`/daikenja:tensei` wrote `daikenja/tensei.md` and its companion
`plan-review-lenses.md` into the Claude home, recorded a
`.tensei-manifest.json`, and appended an import line such as
`@~/.claude/daikenja/tensei.md` to that home's `CLAUDE.md`. This plugin now
delivers the same rules as an output style. With both in place the rules load
twice, and the copy never updates. This skill removes the copy and nothing
else.

**Slash-only, on purpose.** It removes files from the user's home directory
and edits the `CLAUDE.md` that governs every session on the machine. Nothing
should make it fire by itself; the user runs
`/tensei:uninstall-legacy` when they mean to.
`disable-model-invocation: true` enforces that.

## The Claude home

Every path below is relative to **the Claude home of the profile this session
runs in**, written `<home>`:

- `$CLAUDE_CONFIG_DIR` when that variable is set and not empty (read it with
  the shell: `echo "$CLAUDE_CONFIG_DIR"`, or `$env:CLAUDE_CONFIG_DIR` in
  PowerShell);
- otherwise `~/.claude`, in the real OS home directory, not the project
  working tree.

A machine that runs several profiles, each launched with its own
`CLAUDE_CONFIG_DIR`, has one home per profile. This skill only ever touches
the active one; the user runs it once in each profile. Name the resolved home
in the report at Step 2.

## Step 0: the environment gate

Try to list `<home>` and confirm it looks like a live Claude Code install: at
least one of `<home>/settings.json`, `<home>/CLAUDE.md` or `<home>/plugins/`
exists there.

- **It resolves and at least one marker exists.** Proceed.
- **It does not resolve, is empty, or none of the markers exist.** Stop and
  say:

  ```
  This session has no persistent Claude home with a Claude Code install in
  it, so there is no old Tensei copy to remove. Nothing was changed.
  ```

## Step 1: read what is there

Before asking anything, check each of these and note what you find:

- `<home>/daikenja/tensei.md`: present or absent.
- `<home>/daikenja/plan-review-lenses.md`: present or absent.
- `<home>/daikenja/.tensei-manifest.json`: present or absent. Its content
  is not needed; a manifest that will not parse is removed like any other.
- `<home>/CLAUDE.md`: read it if present and count its **import lines**. An
  import line is a line that, after stripping the line ending and surrounding
  whitespace, reads `@` followed by a directory and `/daikenja/tensei.md`,
  where the directory is one of: `~/.claude`; `<home>` written out in full;
  or `<home>` with the user's home folder written as `~`. Read backslashes as
  forward slashes before comparing (a Windows path may use either). Look
  anywhere in the file, not only at the end: another installer may have
  placed it inside a slot of its own. A file that will not read as UTF-8 text
  stops the run: report it, change nothing, and never guess where the line
  is.

**Nothing found** (no file and no import line): one line, "No old Tensei copy
in this profile (`<home>`) -- nothing to remove.", and stop. No gate, no
backup.

## Step 2: report and ask

One short report, then one closed question (`AskUserQuestion`, header
`Uninstall?`):

- the Claude home this run acts on, and that other profiles are not touched;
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
   `<home>/backups/tensei-<UTC timestamp>/` and copy into it every file about
   to be removed, under its own name, plus `<home>/CLAUDE.md` when an import
   line is about to be taken out. If any copy fails, stop and remove nothing.
2. **Remove the import lines.** Delete every import line (same rule as
   Step 1). Keep the file's existing line ending (CRLF stays CRLF), touch no
   other line, and end the file with one newline. The line goes whoever added
   it: the old manifest's `import_line_added_by_skill` no longer decides,
   because the plugin now carries the same rules and a leftover line would
   load them twice.
3. **Remove the files**: `tensei.md`, `plan-review-lenses.md` and
   `.tensei-manifest.json` under `<home>/daikenja/`. Leave the
   `<home>/daikenja/` folder itself and anything else in it alone: it also
   holds the daikenja plugin's own configuration.

Close with one report: what was removed, where the backup is, and that the
change takes effect from the **next** session, because this one already
loaded the old file. On a machine with several profiles, add that each other
profile needs its own run.

## Coexisting with other installers of `CLAUDE.md`

Other tooling may own and regenerate `<home>/CLAUDE.md` from a skeleton and
keep a slot for the import line. If it writes the line back on its next run,
the rules load twice again. Say so in the closing report when the line sat
inside a recognisable installer slot (a comment marker around it), and name
the fix: that installer's template should drop the line. This skill never
edits another installer's template, manifest or reference files.

## Failure cases

| Situation | What to do |
|---|---|
| No persistent Claude home (Step 0) | **Stop.** Nothing changed. Never write into the project tree instead. |
| Nothing to remove | One line naming the home, no gate, no backup. |
| `<home>/CLAUDE.md` will not read as UTF-8 text | **Stop.** Report it; remove nothing. |
| A backup copy fails | **Stop** before removing anything; name the file that could not be copied. |
| The user declines the gate | Write nothing, say so in one line, close. Not a failure. |
| The import line is present but no Tensei file is | Remove the line anyway (backed up): it imports nothing and fails silently. |
| `.tensei-manifest.json` will not parse | Back it up and remove it like the others; its content is not used. |
| A profile's `CLAUDE.md` imports another profile's copy (for example `@~/.claude/daikenja/tensei.md` from a `CLAUDE_CONFIG_DIR` profile) | Remove the line here, as above. Leave the other profile's files alone; they go when the skill runs in that profile. |
