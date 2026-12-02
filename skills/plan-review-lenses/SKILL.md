---
name: plan-review-lenses
description: Loads the plan-review lenses that Tensei's "Recommending a design" section runs on a durable design (architecture, a contract or interface, a process) before it is recommended. Use when Tensei says to review a design recommendation through the lenses.
---

# Plan-review lenses

Tensei is an output style, and an output style cannot name a file by the
plugin's install path. This skill can: it is how Tensei reaches the lens file
this plugin ships, wherever the plugin is installed.

1. **Read `${CLAUDE_PLUGIN_ROOT}/references/plan-review-lenses.md` in full.**
   It is a byte-identical copy of the lens spec in
   `by-carlos/plan-staged-rollout`. Never reconstruct it from memory.
2. **Run the review the way Tensei's "Recommending a design" section says**:
   the design brief in the scratch folder stands in for "the plan", one
   subagent per lens that fires (Simplicity always), each writing to its own
   file, then one digest of about 40 lines merged by a cheaper subagent. The
   conversation reads only the digest.
3. **If the file cannot be read**, say so in one line, naming the path, and
   let the recommendation go out unreviewed. Tensei's rule for a missing lens
   file covers what to say.

This skill writes nothing outside the scratch folder and changes no setting.
