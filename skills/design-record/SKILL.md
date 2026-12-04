---
name: design-record
description: Loads the convention for dated design notes and the rule for where a design's rejected options are recorded. Use when a design recommendation records rejected options, or when a dated design note is written or linked.
---

# Design record

Only a skill can name a file by the plugin's install path, so this is how the
design-note convention this plugin ships is reached, wherever the plugin is
installed.

1. **Read `${CLAUDE_PLUGIN_ROOT}/references/designs.md` in full.** It is a
   byte-identical copy of the convention in `by-carlos/plan-staged-rollout`.
   Never reconstruct it from memory.
2. **Apply this rule:**

   > Rejected options are recorded in the answer. Nothing new is created to
   > hold them, except snapshots under a repo's `docs/designs/` (a dated
   > record of what was agreed; `DECISIONS.md` holds what is in force).
   > Otherwise they outlive the session only in a channel that already
   > exists: the issue or pull request the work belongs to, or a decision log
   > the user already keeps.

3. **If the file cannot be read**, say so in one line, naming the path, still
   apply the rule above, and do not write or link a design note from memory.

This skill governs only `docs/designs/` snapshots: of the places the
convention lists for saving a design, it uses that one alone to hold rejected
options. It changes no setting, and loading it is no permission to create a
file or to post anything.
