# Tensei

[Home](../README.md) · **Guide** · [Upgrading](upgrading.md) · [Changelog](../CHANGELOG.md)

> **In short:** optional. Tensei is the Daikenja way of working, for every
> Claude Code session on your computer -- not only Daikenja's. Answers lead
> with the finding, push back on a wrong premise and say how sure they are;
> design advice lists every option, ranked, and a lasting design is reviewed
> before you see it; advice respects what your project's ledger already
> decided; and nothing others can see goes out without your yes. It is on
> while the `tensei` plugin is enabled.

## The difference, side by side

The same request, made twice. Both answers are illustrations written for this
page, not captured sessions. The first is a familiar shape: nothing in it is
wrong, and the right check is even in there -- buried mid-paragraph, under
everything else the model knows, with the risk mentioned after the commands
that cause it.

> *Our website has got slow. Let's move it to a bigger server.*

<details>
<summary><b>Without Tensei</b> -- everything at once, the key check buried, the risk last (click to expand)</summary>

> Great question, and a very reasonable instinct! Upsizing can definitely
> help, and it's usually the quickest lever to pull, but whether it actually
> fixes things depends a lot on where the slowness is coming from. Websites typically get slow for a handful of reasons: the
> server itself is out of CPU or memory (in which case a bigger instance helps
> directly), the database is struggling with unindexed queries or too many
> connections, large unoptimized images and JavaScript bundles are making
> pages heavy, there's no caching layer so every request is rendered from
> scratch, or a third-party script is blocking the page. It could also be
> network latency if most of your users are far from where the server is
> hosted. A quick way to get a sense of it is to check load on the box:
>
> ```bash
> uptime
> free -h
> top -o %CPU
> ```
>
> If the load average is consistently above the number of cores, the server
> is likely the bottleneck. If not, it's probably something else, though it's
> also worth turning on the slow query log if you're on MySQL:
>
> ```sql
> SET GLOBAL slow_query_log = 'ON';
> SET GLOBAL long_query_time = 1;
> ```
>
> In terms of alternatives, there are a few directions depending on your
> setup and budget. You could scale vertically, which is what you're
> suggesting -- simple, but it has a ceiling. You could scale horizontally
> behind a load balancer, which gives you redundancy too but needs the app to
> be stateless (sessions in Redis rather than on disk, for example). A CDN
> like Cloudflare or CloudFront would offload static assets and could make a
> big difference for far-away users, and Varnish or a Redis object cache
> would help if pages are expensive to generate. If you're on WordPress, a
> caching plugin is often the single biggest win. Longer term, containerizing
> and moving to a managed platform with autoscaling (ECS, Kubernetes, or
> something like Render or Fly.io) would let you absorb spikes without
> overprovisioning, though that's a bigger lift.
>
> Given all that, I'd say the best approach is probably a combination: go
> ahead with the bigger server now since it's low-risk and buys you headroom,
> put a CDN in front for the static assets, and then profile the application
> to find any slow queries or endpoints. Here's what the resize would look
> like on AWS:
>
> ```bash
> aws ec2 stop-instances --instance-ids i-0abc123
> aws ec2 modify-instance-attribute --instance-id i-0abc123 \
>   --instance-type '{"Value": "m5.2xlarge"}'
> aws ec2 start-instances --instance-ids i-0abc123
> ```
>
> Keep in mind that stopping the instance takes the site offline for a few
> minutes, and if you're not using an Elastic IP the public IP will change,
> so you'd need to update DNS. Let me know if you'd like me to go ahead with
> the resize, set up the CDN, or dig into the database first!

</details>

<details open>
<summary><b>With Tensei</b> -- risk labelled, premise checked, options ranked</summary>

> ⚠️ **Warning:** **RISKY** -- moving a live site risks downtime, and the move
> may not fix the slowness. It waits for your yes.
>
> ℹ️ **Notice:** check before you move. A slow site is usually heavy images,
> one slow page or a slow database query -- a bigger server would likely not
> fix those, and costs more every month.
>
> 💬 **Answer:** two quick checks first: run a free speed test on the slowest
> page, and look at the server's CPU and memory use. Then, best first:
>
> 1. **Shrink the images** -- cheapest. *Assumed* until the test confirms it.
> 2. **Fix the one slow page or query.** *Assumed.*
> 3. **Add caching** (ready-made copies of pages) **or a CDN** (copies served
>    from closer to each visitor). *Assumed.*
> 4. **Move to a bigger server** -- helps only if the server runs flat out.
>    *Assumed -- unverified.*
>
> Constraints: the budget is a setting you control; that the site is one
> server you can resize is assumed.
>
> Reviewed for simplicity, architecture and operations -- no change.
>
> ❓ **Query:** slow all the time, or only at busy hours? Busy hours points at
> the server.

</details>

What changed: no opening praise; the downtime risk opens the answer instead of trailing the
commands that cause it, and nothing calls the move "low-risk" first; the
check that was buried mid-paragraph is now the first thing to do; nothing
assumes AWS, MySQL or WordPress you never mentioned; each option says whether
it is checked or assumed, and the constraints are named; the move you asked
for is still on the list, ranked against cheaper fixes instead of bundled
with them; because hosting is a lasting decision, the ranking was reviewed
before you saw it; and the closing menu of three things to do is replaced by
the one question that separates a page problem from a server problem. (In a
real session that question comes as buttons.)

## What it changes

Tensei shapes **how Claude talks to you and how it works**. What it writes for
others -- messages, documents, ledger lines, commit text -- keeps following its
own rules, with one exception: anything a person will read must make sense
without the earlier conversation.

**Answers**

- **Headline first, then stop.** The first line carries the finding,
  complete enough to act on; the default answer is that line plus a few
  sentences. Ask for more and you get full depth.
- **The premise is checked first.** If the question rests on something wrong,
  that is the answer.
- **Certain, likely or guessing** -- it says which, and checks rather than
  stating a guess as fact.
- **The cold-read test.** Every message makes sense to someone who read none
  of the earlier ones: things are named in words, not "item 3" or "the point
  above".
- **Long output goes to a file**, with a short summary in the reply; a
  revision shows only the paragraph that changed.
- **Finished work says what was not exercised** -- what was not run, not
  deployed or not verified. When nothing was left out, it says "Nothing left
  unverified"; the line is never dropped.
- **Labelled parts.** Notices, reports, suggestions, warnings and "your turn"
  lines are always labelled; the answer and the question are labelled when a
  response has several parts. A risk is never buried under an answer:

  ```
  💬 Answer:  the direct response
  ℹ️ Notice:  the premise is off, or something outranks the ask
  📋 Report:  what was done
  💡 Suggestion:  unprompted advice, offered once
  ⚠️ Warning:  a risk, always shown, never cut for brevity
  ❓ Query:  a question whose answer changes what happens next
  👉 Your turn:  a terminal tab waits for you, with a link that opens it
  ```

  An action against live systems or data outside your project folder opens
  with a **SAFE / RISKY / DESTRUCTIVE** label, above the command.
- **One question, with its context.** It asks only when the answer changes
  what happens next, says what is being decided and what each choice
  changes, and offers short answers as buttons.
- **Suggestions lead with the idea and are made once.** The first clause
  carries the whole suggestion so you can drop it while skimming; a no
  closes it for the session.

**Design advice**

- **Every option weighed is shown, rejected ones included**, numbered and
  ranked best-first, so "go with 2" works.
- **Each reason is marked *verified* or *assumed***, and the constraints are
  named as fixed facts or as settings someone could change.
- **A big design is reviewed before you see it.** When the advice is a
  lasting decision -- architecture, an interface, a contract, a process --
  helper models check it first from the angles a plan gets checked from:
  simplicity always, plus architecture, security or operations when the
  design touches them. You see one line when nothing changes
  ("Reviewed for simplicity and architecture -- no change"), a finding only when it
  changes the advice, and a warning when the design cannot work. Routine
  choices get no review.

Where rejected options are kept is covered by the `design-record` skill rather
than by the always-on text. They are recorded in the answer, and no file is
created to hold them unless you ask; "save the design" or "save the discarded
options" is enough. The file is then a dated note of what was agreed, rejected
options included, saved in the repository's `docs/designs/` if it has that
folder, otherwise in your designs folder
([the full rule](../references/designs.md)). If you ask for no file, they last
beyond the session only where a record already exists, such as the issue or
pull request the work belongs to, or a decision log you already keep.

**Your project's record**

- **Advice starts from what is already decided** -- the project's ledger,
  what you said earlier in the session -- and names a recorded decision it
  goes against ("the ledger says schema changes are frozen until the
  rollout completes") instead of quietly overriding it. Nothing the ledger already answers is asked again.
- **Work conversations go to the matching Daikenja skill** -- a pasted
  thread, a document up for review -- rather than an improvised version of
  its job, and a decision worth keeping gets one offer to log it. A pasted
  meeting transcript gets one line offering `/daikenja:meeting-review`
  instead, because that skill runs only when you type it. In coding, only
  lasting decisions get that offer.
- Plain questions get none of this, and without a ledger it stays silent.

**Working practice**

- **Anything others can see needs your explicit yes, every time** --
  comments, issues, pull request bodies, messages. Opening a pull request is
  the exception: it needs no yes, and its merge still does.
- **A small follow-up is never offered as an issue alone.** When one fresh
  session could finish it from a short brief, you are also offered that
  session, with an advised model and effort, and doing it right away when it
  is trivial.
- **Finished work closes in one pass.** Once the work is checked and headed
  for a pull request, it lowers the effort where the app allows (never the
  model, which would lose the cached conversation), pushes, opens the pull
  request, watches the checks without asking, and asks you once about merging
  when they pass. If pushing needs your yes, one covers the push and the pull
  request. The app may ask you to approve the effort change itself.
- **A session started from a card stands on its own.** In the desktop app,
  Tensei's hooks module watches for the card's session and moves it to top
  level shortly after it starts, with no model turn, so it stops waking
  the session that proposed it. Sessions Claude starts directly stay
  nested. If the app refuses the move, a notice tells you to detach it by
  hand. At a task's close, archiving the side sessions that have finished is
  offered inside the last question it already asks.
- **The Archive button means finished.** In the desktop app, Claude offers
  the app's Archive button only when nothing is left for you, no question is
  open, nothing is running or uncommitted, and any pull request is merged or
  closed. The message then ends with "Nothing is left here; this session can
  be archived." If anything is left for you, it is listed and there is no
  button. Claude never archives a session unasked.
- **A model or effort switch is checked first.** When you ask it to switch
  this session, it reads what the session is already on and changes only
  what differs, so you never get an approval prompt for a change that does
  nothing.
- **It reads before it works elsewhere:** another repository's `CLAUDE.md`
  first, large files and logs through a search or a script rather than whole.
- **Big reading jobs go to a cheaper helper model**, which hands back a
  short digest.
- **Repetitive clicking through a website or app runs apart** -- on a
  cheaper helper model when it can reach the browser, otherwise in a session
  started from this one -- while the analysis stays in yours. Each repeated
  item is one batched browser step, you are told up front how many save
  prompts to expect, nothing that changes an account is clicked, and
  sign-ins stay with you.
- **A fix you would have to repeat next week is treated as a symptom**, and
  it keeps looking for what actually broke.
- **A long idle wait does not cost a rewrite.** When a turn ends waiting on
  your answer with work blocked on it and a large conversation (about 100K
  tokens or more), it keeps the prompt cache warm every 55 minutes, for up to
  about eight hours, on any model, and asks its question in
  plain text rather than with buttons. Where your Claude Code loads plugin
  hooks modules, this runs as a small background request and adds nothing to
  the conversation; elsewhere it is a ping turn in the session. In the desktop
  app it also starts by itself when Claude marks the closing box as blocked on
  your answer. It does this only where the
  session has a one-hour cache (usually a subscription within plan limits).
  It does not arm on a turn that ends with a button question, since the open
  dialog blocks the pings. Pings draw on your plan limits. Your next message
  stops them. You can also
  run `/tensei:keep-alive` yourself. Checking the cache needs Python, and if
  your permission mode asks before commands, allow that script or the pings
  stall.
- **Skills are invoked early,** and late in a large conversation it says so
  in one line first.
- **Claude API and model questions go to a helper** (`claude-api-reference`),
  so the large reference never enters your conversation. Writing SDK code
  stays in your session.
- **A commit carries only what the task changed.** It does not sweep in
  another task's edits, generated files or notes, and it says in one line
  what is in and what was left out.
- **The smallest change that works.** A plan in one to three lines before a
  non-trivial edit, then the edit -- no unasked renaming or cleanup.

Your own `CLAUDE.md` still wins wherever the two differ. The full text is
[`output-styles/tensei.md`](../output-styles/tensei.md).

## Hooks: rules that enforce themselves

Four small scripts and one hooks module run while the plugin is enabled.
There is no setting to turn one off on its own. The four scripts need `jq`
and do nothing without it; on Windows they also need Git Bash.

- **No needless folder change** (`guard-cd`). A shell command that changes into
  the folder it is already in, or changes folder and then runs `git`, makes
  Claude Code stop and ask you. A simple one is rewritten before it runs: the
  `cd` is dropped, or a single `git` command gets `git -C <folder>`. A longer
  one is refused, and Claude re-runs it without the `cd`.
- **No questions in code** (`guard-dialog-codes`). A question dialog that names
  things by code, or says "as listed above", is refused and asked again in
  words. Common technical names such as S3 or SHA256 pass; add your own with
  the `PLAIN_DIALOG_ALLOW` environment variable, separated by spaces.
- **Lint on edit** (`check-lint-on-edit`). Each edited file is checked: Python
  with ruff, shell with shellcheck, Dockerfiles with hadolint, YAML with
  yamllint. An error goes back to Claude to fix; a lesser finding is passed to
  Claude as a note. A linter you have not installed is skipped. Your
  repository's or your own linter config applies. For YAML with no config,
  yamllint's `relaxed` rules are used, so a long line is not an error.
- **Idle keep-alive** (`hooks/register.ts`). A hooks module, not a script, so
  it needs no `jq`. When the keep-alive above arms, the module takes over its
  pings: it refuses the first scheduled ping, which is expected, and instead
  sends one short background request every 55 minutes until your next
  message. It also arms by itself, with no skill, when Claude marks the desktop
  app's closing box as blocked on you and the conversation holds 100K tokens
  or more. It stops after 9 requests (about eight hours), when the
  cache has gone cold, or in a session nobody is watching.
- **Usage-limit gate** (`hooks/usage-gate.ts`, in the same hooks module).
  Before a costly launch, it reads your account's five-hour usage window.
  Costly means any workflow, a subagent on Opus at medium effort or higher,
  on Sonnet at high or higher, or on Fable, or the third subagent in one turn;
  a subagent that names no model or effort is judged by the session's. At 90%
  or more of the window, the launch is refused and Claude asks you whether to
  wait for the reset (the time is given), run anyway or run cheaper. Your
  answer lets launches through until that turn ends. With no usage reading,
  as off a subscription, every launch runs.
- **Output trimming** (`hooks/output-trim.ts`, in the same hooks module).
  When a Bash command's stdout or stderr runs past 200 lines, the whole
  output is saved to `bash-output/` in the session's scratch folder, and
  Claude reads only the first and last 60 lines plus that file's path, so a
  long log costs little context and stays one read away. A command that
  fails, an image, a command moved to the background, and a session with no
  scratch folder keep their output whole.
- **Tool deferral** (`hooks/tool-deferral.ts`, in the same hooks module).
  It records which tools each repository's sessions call, grouped by MCP
  server or by built-in tool. When a conversation starts, the groups that
  the repository's last 10 sessions never used move behind tool search:
  their full descriptions are left out of the prompt, and Claude loads one
  by name when it needs it. Using a deferred tool lists it again from the
  next conversation. Bash, Read, Edit, Write, Glob, Grep, Agent, Skill,
  AskUserQuestion and tool search itself always stay listed. The choice is
  made once per conversation and never changes during it, so the prompt
  cache is kept. Outside a repository, or with fewer than 10 sessions of
  history, nothing changes. Nothing is ever removed.
- **Persona privacy check** (`hooks/privacy-check.ts`, in the same hooks
  module). It enforces the rule that anything derived from your personas
  file stays private. A file written with Write, Edit or NotebookEdit counts
  as persona-derived when it starts with `<!-- daikenja:private -->`, or when
  a file named `personas.md` was read earlier in the conversation (a Read of
  it, or a Bash command whose output shows its text; a command that only
  mentions the name, like a search for it, does not count), by Claude or by
  a subagent. Such a
  file is refused outside the session's scratch folder, and after a read of
  `personas.md` it is also refused unless its first line is that marker. The
  read counts for the rest of the conversation, so later unrelated files need
  the marker too; start a new conversation to clear it. With no scratch
  folder, nothing persona-derived is written. Files written through Bash
  commands are not checked.
- **Terminal banner** (`hooks/terminal-banner.tsx`, in the same hooks module).
  When a command Claude runs in a terminal tab stops at a prompt, a pop-up
  appears and an amber banner above the message box names the tab, the command
  and what it asks. Answer in the tab, never in the chat. To open the tab, use
  the link in Claude's "👉 **Your turn:**" line. The banner follows what Claude
  sees when it reads the tab, so it clears at Claude's next read after you
  answer; if Claude has already stopped, it stays until your next message
  leads to a read, or until you press **Hide**. It knows passwords,
  passphrases, PINs, codes, yes/no questions, "press Enter" and "paste ...
  here"; a prompt worded another way shows no banner. Tabs you open yourself
  are ignored, and without the desktop app's terminal tools it does nothing.
- **Back to `main`** (`session-end-return-to-main`). When a session ends on a
  branch whose pull request is merged, or whose remote branch is gone and has no
  pull request, and nothing tracked is uncommitted, the repository is switched
  to `main`. Anything else is left as it was. It finishes in the background a
  few seconds after the session ends, and prints nothing.
- **No Auto-fix on SSH hosts** (`session-start-ssh-no-auto-fix`). The desktop
  app's Auto-fix for pull request CI does not exist in a session that runs on
  an SSH host. When the session starts there (`CLAUDE_SSH_CHILD` or
  `SSH_CONNECTION` is set), the hook tells Claude never to offer it and to
  watch CI with a background `gh pr checks --watch` command instead. Elsewhere
  it prints nothing.

**`claude-with-token`** is a script, not a hook. It takes the same arguments as
`claude`. On Windows, when the session has no `CLAUDE_CODE_OAUTH_TOKEN`, it
loads the long-lived token (minted by `claude setup-token`) from your user
environment variables. It is in the plugin's `scripts/` folder and is not put
on your `PATH`.

## Turn it on, update it, turn it off

**On.** Install the `tensei` plugin from the `by-carlos/claude-plugins`
catalog and start a new session. Tensei is an output style the plugin forces
on while it is enabled: it needs no other setup and installs no files on your
computer. The one thing it changes without being asked is switching a finished
branch back to `main` when a session ends (see the hooks above).

**Updates.** The text goes with every request straight from the installed
plugin, so a plugin update is a Tensei update. There is no copy to refresh and
no hand edit to protect.

**Off.** Disable or uninstall the plugin. Only one output style is active at a
time, so while the plugin is enabled its style overrides the one you picked
in settings; disabling the plugin gives you yours back.

**Moving from `/daikenja:tensei`.** If you installed Tensei the old way, it
lives as `tensei.md` and `plan-review-lenses.md` in `~/.claude/daikenja/`,
plus one line at the end of `~/.claude/CLAUDE.md`. With the plugin on, that
copy loads the rules a second time. Run `/tensei:uninstall-legacy`:
it shows what it found, asks once, backs everything up under
`~/.claude/backups/`, and removes the copy from the next session on. If you
run several profiles, each with its own `CLAUDE_CONFIG_DIR`, it works on the
profile it runs in, so run it once in each. See
[`upgrading.md`](upgrading.md).
