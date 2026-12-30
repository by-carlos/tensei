<!-- decisions-format: 1 -->
# Decisions

Decisions in force. Read the area that covers a path before changing it; add
or edit an entry in the same pull request when a change settles something
future work must respect.

## Delivery

Paths: `output-styles/`, `.claude-plugin/plugin.json`

- **Tensei ships as a plugin output style with `force-for-plugin: true`, not
  as a copied file imported from `CLAUDE.md`.** — the text updates with the
  plugin and nothing has to be re-run by hand. Revisit: if Claude Code drops
  forced plugin styles. Source: by-carlos/claude-lab#331, by-carlos/claude-lab#345
- **Not a session-start hook that injects the text.** — hook output is capped
  at 10,000 characters and the rule text is about 18,000. Revisit: if the cap
  is lifted. Source: by-carlos/claude-lab#331
- **`keep-coding-instructions: true`.** — Tensei shapes answers and working
  practice; it does not replace Claude Code's own software-engineering
  instructions, which a custom style otherwise drops. Revisit: never.
  Source: by-carlos/claude-lab#345

## Lens file

Paths: `references/plan-review-lenses.md`, `skills/plan-review-lenses/`, `tests/vendored.json`

- **The style reaches the lens file through the `plan-review-lenses` skill.**
  — the docs document `${CLAUDE_PLUGIN_ROOT}` in skill bodies but not in
  output styles, so a style cannot name a file by install path. Revisit: if
  output styles gain variable substitution. Source: by-carlos/claude-lab#345
- **`references/plan-review-lenses.md` is a byte-identical copy from
  `by-carlos/plan-staged-rollout`: change it upstream, then re-sync.** —
  `tests/check-vendored.py` enforces it. Revisit: never.
  Source: by-carlos/daikenja#306

## Designs

Paths: `references/designs.md`, `skills/design-record/`, `tests/vendored.json`

- **`references/designs.md` is a byte-identical copy from
  `by-carlos/plan-staged-rollout`, pinned in `tests/vendored.json`: change it
  upstream, then re-sync.** — one repository owns the convention for dated
  design notes, and the pin stops the copy from drifting. Revisit: if that
  repository stops owning the convention. Source: by-carlos/tensei#7
- **The convention and the rejected-options rule are reached through the
  `design-record` skill; the output style gets no line for them.** — only a
  skill can name a file by install path, and every style line goes with every
  request. Revisit: if the skill proves not to load when a design is
  recorded. Source: by-carlos/tensei#7
- **No file is created to hold rejected options unless the user asks; a
  requested save goes where the vendored convention says, rejected options
  included.** — the style's "nothing new is created to hold rejected options"
  limits what is created unasked, and an unrequested file could end up
  committed to a public repository. The style sentence is unchanged. Revisit:
  when the style's "Recommending a design" section is next reworded.
  Source: by-carlos/tensei#7

## Follow-up work

Paths: `output-styles/`

- **The rule that a small follow-up also gets a fresh-session offer lives in
  the output style.** — the offer is made in ordinary conversation, so it has
  to be loaded already; installing Tensei is choosing its rules, so the cost on
  every request is accepted. Rejected: an instruction file read on demand (not
  read before the offer that prompted the rule), the `create-issue` and handoff
  skills (they run only after the offer), and one maintainer's private
  instructions (they do not travel with the plugin). Revisit: if the offer
  moves into a skill that always runs first.
- **"Small" means one fresh session can finish it from a short brief.** — a
  board size is set only after investigation, and not every user has a board.
  Revisit: if the offer misfires on work that needs more than one session.

## End of work

Paths: `output-styles/`

- **Finished work runs push, pull request, CI watch, then one merge question,
  with nothing asked about watching CI.** — the steps are routine, so a
  question between them only waits on the user. Where a push needs a yes,
  it is asked once. Revisit: if users need to approve the push and the pull
  request separately.
- **Opening a pull request needs no yes; its merge does.** — the body can be
  edited, a pull request into a non-default branch ships nothing, and the
  merge question is where the user reviews it. Asking before opening
  duplicated that question and clashed with workflows that open a pull
  request as a required step, such as a staged rollout's stage PR. Editing an
  open pull request's body, comments, issues and messages still need a yes.
  Rejected: an exception for named plugins only (every workflow that opens a
  pull request hits the same clash) and leaving it to each user's
  `CLAUDE.md` (the maintainer's own already carried this exception, so other
  users met a stricter rule than its author). Revisit: if a pull request
  opened unasked exposes something that should have been reviewed first.
- **The close lowers the session's effort, never its model.** — as of
  2026-12-07, in probes with Opus 5.5 and Sonnet 5.5 (app and `claude -p`), no
  effort change broke the prompt cache, while a model switch re-writes it
  because caches are per model. Separately, turn 2 of every probe session
  re-wrote the cache past the static system and tools prefix (about 20-25K
  tokens), with or without a setting change; cause unknown. The desktop app's
  effort tool says the app asks the user before a session changes its own
  effort, outside bypass mode (read, not exercised). Revisit: on a release
  that changes caching or that prompt.

## Session close

Paths: `output-styles/`

- **Card sessions are moved to top level by the hooks module; the user
  archives the old session.** — as of 2026-12-20 in the desktop app on an SSH
  host, a module's `detach_session` call moved a clicked card's session,
  although the tool's description says a suggested task is refused, and its
  `list_sessions` calls answered. Its `archive_session` call was refused.
  Each turn a nested session ends wakes its parent, billed on the parent's
  whole context; once moved it does not. Sessions started directly stay
  nested: they are delegated work. Rejected: asking to archive (each answer
  is a turn on the full context), a 1-day inactive auto-archive (takes
  sessions worth keeping), and marking the brief so the child moves itself
  (rewrites the model's call). Replaces the self-archive rule of
  by-carlos/tensei#26. Revisit: if the app stops waking a parent, lets a
  module archive, or refuses the move.
- **Only a finished session offers the app's Archive button, and it ends with
  one exact line.** — as of 2026-12-23, a replay of 916 desktop sessions found
  that "no question open and the pull request merged" also matched 91 of 208
  sessions whose last message still listed something for the user (text
  matching, approximate), and 3 of the 8 closings that offered the button did
  too. The button is the app's own, and no message followed any of those 8, so
  a click appears to cost no turn (not confirmed by a click). The last line,
  "Nothing is left here; this session can be archived.", is an interface: the
  app's `list_events` hides a closing call's buttons, so a clean-up task can
  find finished sessions only by that text. Change it only together with its
  readers. Rejected: a module that archives on a timer (refused, above), and
  the app's archive-on-merge setting (ignores what is left for the user).
  Replaces "The style never asks to archive the current session". Revisit: if
  a click turns out to cost a turn, or `list_events` shows the buttons.

## Runs

Paths: `output-styles/`

- **In a run that queues outward actions, the style asks for them once, in the
  end-of-run ask, and critical work keeps its gates.** — the operator is away
  during a run, so a question per post, comment or status move would stop it.
  The style only says what the session does; which run queues, what counts as
  critical and how the queue is executed stay in the plugin that runs it.
  Rejected: asking at the moment (stops the run), and repeating the run's flags
  in the style (two places to drift). Revisit: if a queued action turns out to
  need its answer before the run ends.

## Idle cache and API questions

Paths: `skills/keep-alive/`, `hooks/keep-alive.ts`, `hooks/register.ts`, `agents/`,
`output-styles/`, `tests/test-cache-status.py`, `tests/keep-alive.test.ts`, `tests/keep-alive-button.test.ts`

- **The keep-alive skill and the Claude API reference agent live in Tensei and
  are always on, with no per-user setting.** — they are part of the way of
  working, and rules kept in one person's instructions do not travel with the
  plugin. The keep-alive's footer button turns its pings off or up for one
  session; nothing is stored beyond it. Revisit: if users need a lasting
  setting. Source:
  by-carlos/tensei#18
- **Keep-alive arms only when the session transcript shows a one-hour cache,
  with no override.** — on a five-minute cache every 50-minute ping rewrites
  the whole context. Revisit: if Claude Code exposes the cache lifetime to the
  model directly, or the transcript stops recording it. Source:
  by-carlos/tensei#18
- **The ping ceiling is 9, on every model, with no price list.** — it is
  `(2 - r) / (2r)` at `r` = 0.1, the highest cache-read price as a share of
  input (2026-12-27); a skill ping reads the context twice, the tool call and
  the reply. A list by model name went stale at the next release: Opus 5.6 and
  Sonnet 5.6 were priced at twice their real rate. In a replay of one user's
  desktop sessions from about two weeks, 48 of the 52 idle gaps over an hour
  that ended in a return fell within 9 pings. Rejected: a list per model
  (longer waits on cheap models, but upkeep at every release), and matching
  "5.5 or later" (guesses future prices). Revisit: if a model reads its cache
  at more than 0.1x.
- **Where Tensei's hooks module loads, it does the keep-alive's pinging, and
  it arms at the end of every answered turn above 100K tokens, for 2 pings.**
  — the module forks the conversation in the background, one request that reads
  the cache once and writes nothing (measured 2026-12-18: 190,124 tokens read,
  0 written). It takes over by refusing the skill's first `ScheduleWakeup`
  call, so the skill's pings remain the fallback where modules do not load. A
  fork names no effort: on a model where effort is one setting of the whole
  request, another level rewrites the conversation. No rule asks the model to
  arm it: that rule armed about 7% of large sessions (14 of 213, 2026-12-27),
  and a `blocked` closing box was missed too often. In a replay of five weeks
  of one user's sessions at list prices (2026-12-30), 2 pings on every large
  turn saved about $28 of $2,800 and lost about $6 if no abandoned session ever
  closes; the sum depends on how long abandoned sessions stay running, which is
  read from an undocumented transcript record. Below 100K almost no session
  came back late (0.2%). Rejected: 9 pings on every large turn (about $41, but
  a $119 loss if sessions never close, which is why it was rejected on
  2026-12-27), 3 pings ($31, or a $21 loss), arming only on `blocked` (under
  $10), and a count per model (7 to 16 late returns each, too few to tell
  apart). The pings also stop Claude Code's `idleCompaction` from acting on a
  large idle session while they run. Revisit: after another month of sessions,
  or if the replay's figures turn negative.
- **The keep-alive fires every 55 minutes, not 50.** — a ping takes seconds,
  so five minutes under the one-hour lifetime is enough margin, and the
  longer interval covers about 10% more time per ping. A machine that sleeps
  delays the timer at either interval. Revisit: if pings land on a cold cache.

## Hooks

Paths: `hooks/`, `scripts/claude-with-token`, `tests/usage-gate.test.ts`, `tests/output-trim.test.ts`, `tests/tool-deferral.test.ts`, `tests/privacy-check.test.ts`, `hooks/terminal-banner.tsx`, `types/`, `tests/terminal-banner.test.tsx`

- **The guard, lint and session-end hooks and the token script ship in Tensei,
  and the hooks are always on, with no per-user setting.** — the rules they
  enforce are only partly followed when written down alone. Rejected: wiring
  them through the Claude home folder (needs a setup script Tensei lacks) and a
  per-user switch per hook. Revisit: if users need to turn one off. Source:
  by-carlos/tensei#19
- **A session-end hook does its work in the background.** — Claude Code gives a
  plugin's session-end hooks about 1.5 seconds whatever timeout they set (tested
  with a sleeping hook), and a GitHub lookup can take longer. Revisit: if the
  budget starts to follow the hook's timeout. Source: by-carlos/tensei#19
- **With no yamllint config in reach, the lint hook uses the `relaxed`
  preset.** — the default preset blocks on a line over 80 characters, which
  fails ordinary workflow files. Revisit: if real YAML errors get through.
  Source: by-carlos/tensei#19
- **The `cd` guard rewrites only a leading `cd` followed by one plain
  command; everything else is refused.** — a rewrite saves a retry turn paid
  at the session's full context, and the hook returns the new input with no
  permission decision, so every permission rule and auto mode's check still
  judge it. Rejected: rewriting longer chains (it would guess which parts
  need the folder) and approving the rewritten call from the hook (it would
  skip those checks). Revisit: if denials of longer chains stay common.
- **A session-start hook, not a style rule, tells an SSH-host session that
  Auto-fix is absent.** — the app's prompt says to offer Auto-fix, and the
  style's "when it has one" left the judgement to the model, which kept
  offering. The hook keys on `CLAUDE_SSH_CHILD` or `SSH_CONNECTION` and adds
  nothing off SSH, where a style rule would cost every session a line.
  Rejected: a rule in the global `CLAUDE.md` (per machine, outside the plugin)
  and relying on the app's refusal (works only within one session, after an
  offer). Revisit: if `get_status` ever reports whether Auto-fix is available.
- **The usage-limit gate refuses costly `Agent` and `Workflow` calls at 90% of
  the five-hour window, and fails open.** — it is advisory: no reading, no
  subscription or any error lets the launch run. A subagent that names no
  model or effort is judged by the session's (`$.session.model()` and
  `CLAUDE_EFFORT`), so an agent type whose own definition picks a cheaper
  model may be asked about needlessly; the gate errs toward asking. After a
  refusal, the user's next typed prompt or answered dialog lets launches
  through until that turn ends. Rejected: judging at `agent.spawn` (it fires
  before the model is resolved, and per workflow agent rather than per run),
  and a fixed override phrase (a dialog answer raises no prompt). Revisit: if
  the engine exposes a subagent's resolved model before it starts.
- **Bash output past 200 lines is trimmed at `tool.run` by rewriting Bash's
  `stdout` and `stderr`, and the trim fails open.** — the whole output goes to
  `bash-output/<call id>.txt` in the session's scratch folder first, and each
  stream keeps its first and last 60 lines around a line naming that file. It
  rewrites the tool's record, not `content`: the engine ignores a `content`
  answer once a tool that is no MCP server's has run. An errored result
  (which carries the error text, not the record), an image, a command moved
  to the background, a session with no scratch folder, or any error leaves
  the output whole. Rejected: answering with `content` (ignored for Bash) and
  a `{ deny }` carrying the trimmed text for errored runs (it would read as a
  refusal; untested). Revisit: if a failing command's long output proves
  common enough to trim, once an errored result's rewrite is verified.
- **Tool deferral moves the tool families that a repository's last 10
  sessions never called behind ToolSearch, at `tool.describe`, once per
  conversation, and fails open.** — a family is an MCP server's tools
  (`mcp__<server>`) or one built-in tool by its name; ToolSearch, Bash, Read,
  Edit, Write, Glob, Grep, Agent, Skill and AskUserQuestion are never moved.
  Every tool call is recorded by family in `$.store`, keyed by the
  repository's main root (so worktrees share one record) and written at each
  turn's end. Only sessions that called a tool count, and with fewer than 10
  of them nothing moves. The decision is stored with the session's own line,
  so a reload or a compaction answers the same, and it never sets
  `breakPromptCache`. A deferred tool is still one ToolSearch away, and a
  call to it lists it again from the next conversation. No repository, a
  malformed record or any error leaves the engine's placement. Rejected:
  `tool.offer` (it hides a tool from the model, which ToolSearch then cannot
  find), and grouping MCP tools one by one (one server's tools are used
  together, and per-tool history would defer half a server). Revisit: if
  10 sessions proves too few or too many, or a deferred tool is missed often.
- **The persona privacy check guards Write, Edit and NotebookEdit at
  `tool.call`, and fails closed once it has judged a write persona-derived.**
  — a write counts when its new text or the file it leaves starts with
  `<!-- daikenja:private -->`, or when `personas.md` was read earlier in the
  conversation (a Read of it, or a Bash command whose output carries its
  text: at `tool.run`, a command naming the file has its output compared
  with the lines of 16 characters or more of each `personas.md` it names, so
  a grep for the name does not count; when no named file can be read, a
  reading command such as `cat` or `head` on it counts). It is refused
  outside the scratch folder (both paths resolved through links), and after
  such a read also unless the file's first line is the marker; an Edit is
  judged by the file it leaves, and one whose file cannot be read is refused
  with a pointer to Write. The read counts from any loop, a subagent's too:
  the subagent's report carries what it read into the main loop, and the
  record is keyed by session id, which a subagent shares. It lasts the rest
  of the conversation, so unrelated writes to the scratch folder need the
  marker too, a cost accepted for a simple, safe rule. The read is kept in
  the module and in `$.store` (session ids only, the last 50), so a reload
  keeps it. An error after the judgement refuses the write (the hook's
  `.catch`); any earlier error lets it through. Not covered: files written
  through Bash or an MCP tool. Rejected: `$.state` (it needs a types
  contract in the manifest, a new shipped folder, for one flag), and
  counting only main-loop reads (a subagent's digest of the personas file
  would escape), and counting any Bash command that names the file (a grep
  for the name in this repository blocked every later write). Revisit: if
  Bash redirects of persona content turn up, or the conversation-long hold
  proves too costly.
- **A banner shows while a command Claude runs in a terminal tab waits at a
  prompt; the link in the style's "Your turn" line opens the tab.** — the
  desktop app no longer opens the Terminal panel by itself. The module looks at
  the last line of each tab read Claude makes, and the style tells Claude to
  read a tab after starting it and while it waits. The tabs are kept in
  `$.state`, because only that redraws a banner, so the manifest names a types
  contract (`types/`). It is drawn in the theme's `warning` color, which
  follows light and dark mode. Rejected: the module reading the tabs itself on
  a timer, which would clear the banner while Claude is idle (as of 2026-12-24,
  Claude Code refuses a module's own terminal calls in an SSH session),
  judging by the command, `sudo`, `su` and the like (as of 2026-12-24, of 27 different commands that stopped at a
  prompt in one user's sessions, 11 were plain `ssh` password prompts it
  misses, and it stays up after the answer), opening the panel from the module
  (on an SSH host the app answered that the session is in no window while it
  was on screen), and a solid bright yellow box (hard on the eyes). Revisit: if
  the app opens the panel for a waiting tab again, reports that a tab waits
  for input, or lets a module read a tab over SSH.

## Legacy install

Paths: `skills/uninstall-legacy/`, `docs/upgrading.md`

- **The old installer became an uninstaller that removes the copy-based
  install, backing up first.** — with the plugin on, the copy would load the
  rules twice. Revisit: once no machine has the copy. Source: by-carlos/claude-lab#345
- **The uninstaller removes the import line whoever added it.** — the old
  manifest's `import_line_added_by_skill` guarded a user's hand-written line,
  but any copy of that line now duplicates the plugin. Revisit: never.
  Source: by-carlos/claude-lab#345
- **The uninstaller acts on the active profile's Claude home only.** — it
  resolves `$CLAUDE_CONFIG_DIR`, else `~/.claude`, so a machine with several
  profiles runs it once per profile and one run never deletes another
  profile's files. An import line counts whether it names `~/.claude` or the
  profile's folder in full, as setup tools write it. Revisit: once no machine
  has the copy. Source: by-carlos/claude-lab#346

## Repository

Paths: `.github/`, `CLAUDE.md`

- **History kept through `git filter-repo`, commit messages not rewritten.** —
  blame on the rules survives; `#N` in old commits means
  `by-carlos/daikenja#N`. Revisit: never. Source: by-carlos/claude-lab#345
- **`CLAUDE.md` describes the rulesets as GitHub enforces them** (0 required
  approvals, no code-owner review). — daikenja's own `CLAUDE.md` still says
  a code-owner approval is required, which its ruleset does not enforce.
  Revisit: when a ruleset changes. Source: by-carlos/claude-lab#345
