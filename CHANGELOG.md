# Changelog

All notable changes to Tensei are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/).

Versions 0.1.0 to 0.3.1 shipped inside `by-carlos/daikenja` releases, before
Tensei moved to this repository. They are kept here as history, mapped to the
daikenja release that carried them, and have no tags in this repository.
`#N` in those entries means `by-carlos/daikenja#N`.

## [0.15.0] - 2026-12-31

### Added

- **A keep-alive button in the prompt footer.** It shows the setting and, while
  the pings run, how many went out. Press it to cycle about three hours (the
  default), about nine hours and off, for that session.

### Changed

- **Every large session is now kept warm for about three hours**, not only one
  marked as waiting on you: the module arms at the end of each answered turn
  above 100K tokens, with 2 pings instead of up to 9.
- **Claude no longer arms the keep-alive by itself through the skill.** The
  rule that asked it to is gone; `/tensei:keep-alive` still works when you run
  it.
- **A question asked in plain text marks the session as waiting.** Claude is
  told to mark the closing box as blocked, with or without buttons.

## [0.14.0] - 2026-12-27

### Added

- **In the desktop app, the idle keep-alive now arms by itself.** When Claude
  marks the closing box as blocked on your answer and the conversation holds
  100K tokens or more, the background pings start at the end of the turn. Before,
  they started only if Claude remembered to run the keep-alive skill.

### Changed

- **The keep-alive stops after 9 pings, about eight hours, on every model.**
  The limit used to depend on a price list by model name, which counted Opus
  5.6 and Sonnet 5.6 at twice their real cache price. On models that allowed
  longer waits (Opus 5.5, Sonnet 5.5 and Fable), a longer wait now stops at
  eight hours too.

## [0.13.0] - 2026-12-25

### Added

- **A terminal tab that waits for you now says so.** Whenever a tab needs a
  password, a PIN or a yes/no, Claude's message ends with a line of its own,
  "👉 **Your turn:**", with what to type and a bold link that opens the tab. The
  line is repeated until the tab stops waiting, and Claude never asks for a
  password or PIN in the chat.
- **A banner while a terminal tab waits for you.** When a command Claude runs
  in a terminal tab stops at a prompt (a password, a PIN, a yes/no, "press
  Enter"), a pop-up and an amber banner above the message box name the tab, the
  command and what it asks. It clears when Claude next reads the tab after you
  answer, or when you press Hide.

### Changed

- **A finished session now offers the desktop app's Archive button.** It
  appears only when nothing is left for you, and the message ends with
  "Nothing is left here; this session can be archived." If anything is left,
  Claude lists it and shows no button. Before, Claude only mentioned that a
  session could be archived, and only when its work had moved elsewhere.
- **The simplicity review now catches untested assumptions about outside
  tools.** Before a design is recommended, that review also flags a decision
  that relies on unverified behaviour of a tool or service, when nothing in the
  plan tries the real thing or says who verifies it instead. The text comes
  from `by-carlos/plan-staged-rollout`; the copy here was refreshed.

## [0.12.1] - 2026-12-20

### Changed

- **A run that queues outward actions asks for them once, at its end.** The
  output style now says that in such a run, posts, comments and status moves
  are queued and listed in the end-of-run ask instead of asked one by one,
  while a critical unit still stops for the operator. Sessions outside a run
  see no change.

## [0.12.0] - 2026-12-20

### Added

- **Sessions started from a card move to top level by themselves.** The hooks
  module watches for a proposed card's session and detaches it, so it no
  longer wakes the session that proposed it on every turn. Sessions Claude
  starts directly stay nested.

### Changed

- **Claude no longer asks to archive a session whose work moved on.** It says
  in one line that the session can be archived, and leaves that to you.

## [0.11.0] - 2026-12-19

### Changed

- **A session on an SSH host no longer offers Auto-fix.** The desktop app's
  Auto-fix does not exist there, yet the app's prompt kept getting it offered.
  A new session-start hook (`session-start-ssh-no-auto-fix`) tells such a
  session never to offer it and to watch CI with the background `gh pr checks`
  command. The style's CI line now defers to that notice. Sessions off SSH
  see no change.

- **Auto keep-alive no longer arms on a turn that ends with a dialog.** An
  open dialog blocks the pings, so arming there did nothing useful. A merge
  confirmation counts as a dialog. The explicit `/tensei:keep-alive`, the
  ~100K floor and the 50-minute ping are unchanged.
- **The keep-alive pings every 55 minutes instead of 50**, so each ping
  covers about 10% more idle time.

### Added

- **A hooks module does the keep-alive's pinging in the background.** Where
  Claude Code loads plugin hooks modules, the module refuses the skill's
  first scheduled ping and instead sends one short request every 55 minutes
  until the next message, which reads the cache once and adds no turn to the
  conversation. It stops at the break-even point, on a cold cache, or in a
  session nobody is watching. Elsewhere the skill's pings run as before.
- **A usage-limit gate stops costly launches near the five-hour limit.** The
  hooks module refuses a workflow, an expensive subagent (Opus from medium
  effort, Sonnet from high, any Fable) or a third subagent in one turn when
  the account's five-hour window is at 90% or more, and Claude asks whether
  to wait for the reset, run anyway or run cheaper. The answer lets launches
  through until that turn ends. Without a usage reading it does nothing.
- **Long Bash output is trimmed to its head and tail.** When a command's
  stdout or stderr runs past 200 lines, the hooks module saves the whole
  output to a file in the session's scratch folder, and Claude reads the
  first and last 60 lines plus that file's path. Errors, images, background
  commands and sessions without a scratch folder keep their output whole.
- **Tools a repository never uses wait behind tool search.** The hooks module
  records which tools each repository's sessions call, grouped by MCP server
  or by built-in tool. A new conversation lists in full only the groups that
  the repository's last 10 sessions used; the rest load through tool search
  when Claude asks for them, and using one lists it again next time. Core
  tools such as Bash, Read and Edit always stay listed. With fewer than 10
  sessions of history, or outside a repository, nothing changes.
- **Persona-derived files can only be written to the scratch folder.** The
  hooks module refuses a Write, Edit or NotebookEdit of a persona-derived
  file outside the session's scratch folder. A file counts as persona-derived
  when it starts with `<!-- daikenja:private -->`, or when `personas.md` was
  read earlier in the conversation, by Claude or a subagent; after such a
  read, every file written must also start with that line, unrelated ones
  included. The refusal tells Claude where to write and what the first line
  must be. Files written through Bash are not checked.

## [0.10.0] - 2026-12-15

### Changed

- **Opening a pull request no longer asks for a yes; its merge still does.**
  The rule on visible actions covered pull request bodies, which made Claude
  ask before opening a pull request that a workflow requires, such as a
  staged rollout's stage PR. Comments, issues, messages and edits to an open
  pull request's body still need a yes.
- **The `cd` guard rewrites the two simple cases instead of refusing them.**
  `cd <current folder> && <command>` runs as `<command>`, and
  `cd <folder> && git <one git command>` runs as `git -C <folder> ...`, so
  Claude no longer spends a turn retrying. The rewritten command still goes
  through every permission rule. Anything longer is refused as before.

## [0.9.1] - 2026-12-14

### Changed

- **The plan-review lenses reference follows its upstream wording.** The
  vendored copy of `plan-review.md` now says a plan is for work of about 10 or
  more sessions, where it said four or more. This re-syncs the pinned copy
  after `by-carlos/plan-staged-rollout` changed it, which had turned the daily
  `vendored-drift` check red.

## [0.9.0] - 2026-12-10

### Added

- **A session closes once its work has moved to another session.** Where the
  app can archive sessions, it asks once whether to archive itself when the
  remaining work moves out; on a yes it detaches the sessions it started,
  writes its closing message and archives itself, so it stops being woken,
  and billed a turn on its whole context, each time that session ends a turn.
  Finished side sessions are offered for archiving inside the task's last
  question, and keep-alive no longer arms on a turn whose work moved out.

## [0.8.0] - 2026-12-09

### Added

- **CI is still watched when Auto-fix is refused.** The session stops
  offering Auto-fix once the app refuses it, and starts a background
  `gh pr checks --watch --fail-fast` with a 30-minute timeout instead, which
  spends no tokens while waiting.

## [0.7.0] - 2026-12-08

**Codename:** Tensura 2

### Added

- **Finished work closes in one pass.** When checked work is headed for a pull
  request, the effort is lowered where the app allows it (never the model),
  the branch is pushed, the pull request opened, CI watched without asking,
  and the merge asked about once, when the checks pass. A push or pull request
  that needs your yes gets one question for both.
- **Idle waits are kept warm.** A new `/tensei:keep-alive` skill pings an idle
  session so its prompt cache does not lapse, and the output style arms it
  when a turn ends blocked on your answer with a large conversation. It runs
  only on a one-hour cache, stops at the break-even point and stops on your
  next message. A second rule has skills invoked early.
- **A Claude API reference helper.** The `tensei:claude-api-reference` agent
  answers API and model questions without loading the large reference into the
  conversation, and the output style sends such questions to it.
- **Hooks that enforce the rules as the agent works.** Four are always on: one
  refuses a `cd` that would make Claude Code ask for approval, one refuses a
  question dialog that asks in codes, one lints each edited file, and one moves
  a repository back to `main` when a session ends on a finished branch. A
  `claude-with-token` script runs the CLI with a long-lived token loaded.

## [0.6.0] - 2026-12-07

### Added

- **Repetitive browser or GUI driving runs apart from the main session.** A
  new Working practice rule sends mechanical web capture to a cheaper-model
  subagent that has the browser tools, or else to a session started from the
  current one, batches each repeated item into one browser call, says up
  front how many save prompts to expect, and never clicks a control that
  changes an account. Sign-ins and save prompts stay with the user.

### Fixed

- **A model or effort switch is checked before it is made.** A new Working
  practice rule reads the session's current model and effort first, switches
  only what differs, and makes no call when nothing does, so a request to
  switch to the tier the session is already on no longer raises an approval
  prompt for a change that does nothing.

## [0.5.0] - 2026-12-04

### Added

- **A small follow-up is never offered as an issue alone.** When one fresh
  session can finish it from a short brief, the same question also offers that
  session, with an advised model and effort, and doing it right away when it
  is trivial. This applies inside a skill's own follow-up dialog too.
- **A `design-record` skill says where a design's rejected options are
  recorded.** They stay in the answer, and no file is created to hold them
  unless you ask. A requested save is a dated design note, rejected options
  included, in the place the designs-folder reference gives. The skill reads
  that reference, `references/designs.md`, a pinned copy from
  `by-carlos/plan-staged-rollout`. The output style is unchanged.

## [0.4.1] - 2026-12-03

### Fixed

- **The release workflow can create the `release` branch.** It pushed the
  tagged commit to a bare `release`, which git expands only when the branch
  already exists on the remote, so the 0.4.0 release tagged and published but
  left `release` uncreated until it was pushed by hand. It now pushes to
  `refs/heads/release`, and the documented manual step does the same.
- **`/tensei:uninstall-legacy` works in the profile it runs in.** It always
  acted on `~/.claude`, so in a profile launched with its own
  `CLAUDE_CONFIG_DIR` it cleaned the default profile and left that
  profile's copy behind. It now resolves `$CLAUDE_CONFIG_DIR` first, and it
  also recognises an import line that names the profile's folder in full.

## [0.4.0] - 2026-12-03

### Added

- **Tensei is now its own plugin, `tensei`, delivered as an output
  style that switches itself on while the plugin is enabled**
  (`force-for-plugin: true`). Its text goes with every request and updates
  with the plugin, so there is no copied file and no setup step to re-run.
  The repository was split out of `by-carlos/daikenja` with the history of
  the Tensei files kept.
- **A `plan-review-lenses` skill.** An output style cannot name a file by the
  plugin's install path, so the design-review step now loads this skill,
  which reads the lens file shipped with the plugin. The rule text no longer
  points at `~/.claude/daikenja/plan-review-lenses.md`.
- **`/tensei:uninstall-legacy` removes the old copy-based install**
  (`~/.claude/daikenja/tensei.md`, `plan-review-lenses.md`,
  `.tensei-manifest.json` and the import line in `~/.claude/CLAUDE.md`),
  backing everything up first, so the rules do not load twice. It replaces
  the `/daikenja:tensei` installer, whose history it carries.
- Repository policy, CI (`gitleaks`, `validate`), the vendored-copy drift
  check and the release workflows, copied from `by-carlos/daikenja`.

### Changed (carried over from daikenja after 0.14.0)

- **Two working-practice rules.** Finished work says what was not exercised
  -- not run, not deployed or not verified -- and reads "Nothing left
  unverified" when nothing was left out; the line is never omitted. A commit
  carries only what the task changed and says in one line what is in and
  what was left out. (#342)
- **A pasted meeting transcript is no longer routed to `meeting-review`**,
  which now starts only when typed; Claude offers the command once, in one
  line. (#345)

## [0.3.1] - 2026-11-13

Shipped in daikenja 0.14.0.

- **Anything derived from persona notes stays in the scratch folder, marked
  private.** A role-play review, a reply plan built around a person's
  predicted reaction, or a digest quoting either is written only to the
  session's scratch folder, never the working folder or a repository, and
  its first line is `<!-- daikenja:private -->`. The "long output goes to a
  file" rule points at this exception. (#339)

## [0.3.0] - 2026-11-04

Shipped in daikenja 0.13.1.

- **Tensei carries a way of working, not only a conversational register.**
  *Recommending a design* lists every option weighed, ranked best-first, with
  each reason marked verified or assumed and the constraints named as fixed
  facts or settings. *Working practice* asks for an explicit yes before
  anything others can see, reads another repository's `CLAUDE.md` first,
  creates no worktree unasked, keeps repository facts out of memory, caps how
  much is read into the conversation, and hands reading and contract-filling
  to subagents. The discipline gains three rules: long output goes to a file,
  revisions show only the changed paragraph, and a fix that has to be
  repeated is treated as a symptom. (#300)
- **A durable design is reviewed before it is recommended**, through the
  planning plugin's plan-review lenses, in subagents that write to files,
  with one merged digest coming back. The lens spec ships as a byte-identical
  copy of `by-carlos/plan-staged-rollout`'s `plan-review.md`. (#306, #307)
- **Installing is a single acknowledgement**: five to eight plain lines on
  what changes, then "Adopt this way of working?". (#300)
- **A risk label opens the response**, above the command it covers.
- **No pointer to a file only its author has**: the dialog recap rule is
  written out in place.
- **A recorded decision is named in words, not by ID.** (#326)
- **The guide page describes all of Tensei**, with the same question
  answered without and with it. (#302, #325)

## [0.2.0] - 2026-09-30

Shipped in daikenja 0.12.0.

- **A cold-read test opens Tensei: every message must make sense to a reader
  who saw none of the earlier ones.** Names come first with any code in
  brackets after; no "item 3" or "listed above", and no invented labels. A
  question states what is being decided, the options and what each changes.
  A warning states the risk to the user and their choice. A finished task
  ends with what is left for the user, and status verbs say exactly what
  happened. The test outranks the brevity cap, and it also binds
  deliverables a person will read. (#288)

## [0.1.0] - 2026-09-09

Shipped in daikenja 0.9.0.

- **`/daikenja:tensei` installs, updates or removes Tensei**
  (`~/.claude/daikenja/tensei.md`) and its `CLAUDE.md` import line, with the
  answer-shaping, register and query-mechanics contract. A five-state model
  tracked in `~/.claude/daikenja/.tensei-manifest.json` means an update never
  overwrites a hand-edited copy without saying so first, and every write is
  backed up first. Query mechanics covers the case where no user reply
  separates the substance turn from the dialog turn. (#238)

[Unreleased]: https://github.com/by-carlos/tensei/compare/v0.15.0...HEAD
[0.15.0]: https://github.com/by-carlos/tensei/releases/tag/v0.15.0
[0.14.0]: https://github.com/by-carlos/tensei/releases/tag/v0.14.0
[0.13.0]: https://github.com/by-carlos/tensei/releases/tag/v0.13.0
[0.12.1]: https://github.com/by-carlos/tensei/releases/tag/v0.12.1
[0.12.0]: https://github.com/by-carlos/tensei/releases/tag/v0.12.0
[0.11.0]: https://github.com/by-carlos/tensei/releases/tag/v0.11.0
[0.10.0]: https://github.com/by-carlos/tensei/releases/tag/v0.10.0
[0.9.1]: https://github.com/by-carlos/tensei/releases/tag/v0.9.1
[0.9.0]: https://github.com/by-carlos/tensei/releases/tag/v0.9.0
[0.8.0]: https://github.com/by-carlos/tensei/releases/tag/v0.8.0
[0.7.0]: https://github.com/by-carlos/tensei/releases/tag/v0.7.0
[0.6.0]: https://github.com/by-carlos/tensei/releases/tag/v0.6.0
[0.5.0]: https://github.com/by-carlos/tensei/releases/tag/v0.5.0
[0.4.1]: https://github.com/by-carlos/tensei/releases/tag/v0.4.1
[0.4.0]: https://github.com/by-carlos/tensei/releases/tag/v0.4.0
