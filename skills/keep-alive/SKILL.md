---
name: keep-alive
description: 'Keeps a session''s prompt cache warm through a genuine idle gap with periodic no-op pings, instead of paying a full-context rewrite when the cache lapses. Only where the session has a one-hour cache. Use when the user says "/keep-alive", "I''m stepping away for a while", or is waiting on a long external build or deploy. The hooks module keeps a large session warm for about three hours without this skill; use it for a longer wait.'
---

# Keep Alive

A session that sits idle past its prompt-cache lifetime pays a **full-context
rewrite** on the next real turn instead of a cheap read. This skill pings the
session every 55 minutes so a **one-hour** cache never lapses.

It calls `ScheduleWakeup` with `delaySeconds: 3300`. That tool is documented
for a self-paced `/loop`; using it directly works in practice but is not
documented. If the session has no `ScheduleWakeup`, say so in one line and
stop.

**Where Tensei's hooks module runs, it does the pinging.** It refuses the
first ping's `ScheduleWakeup` call, and the refusal says nothing was
scheduled. That is expected: the module then keeps the cache warm in the
background, with one cheap request every 55 minutes, until the next message.
Write the pending question and end the turn, as section 3 says. Where the
module does not load, the pings below run as written.

The module also arms itself, without this skill, at the end of every answered
turn above 100K tokens: 2 pings, about three hours. Its button in the prompt
footer cycles that, 9 pings (about nine hours) and off, and shows the pings
sent while the timer runs. So this skill is for a gap longer than that, a
smaller conversation, or a session where the module does not load.

**When to use it.** A genuine idle gap: stepping away for a while, or waiting
on a long external build or deploy. **Never invoke it to "play it safe" during
active work**: each ping costs real cache reads, so pinging through a gap that
was never going to happen is pure waste. Claude Code can also compact a large
idle conversation shortly before the cache expires (the `idleCompaction`
setting); pings stop that from happening, so use this when the full context is
worth keeping.

This skill writes nothing that outlives the session. The start line and the
stop report follow Tensei's output style; a ping's reply is the bare word
`ok`.

## 1. Check the cache before arming

```bash
python3 "${CLAUDE_PLUGIN_ROOT}/skills/keep-alive/scripts/cache_status.py" ${CLAUDE_SESSION_ID}
```

(`python` where that is the interpreter's name.) It prints `ttl`,
`context_tokens`, `cache_read` and `cache_written` from the session's
transcript.

**Arm only when `ttl` is `1h`.** On a `5m` cache every 55-minute ping rewrites
the whole context, which costs far more than letting it lapse once. Claude
Code gives a one-hour cache on a subscription within its plan limits; an API
key, usage credits or a cloud provider usually get five minutes. On `5m` or
`unknown`, or when the script cannot run, do not arm, and say why in one line.
There is no override.

The skill does not gate on size: mention `context_tokens` once at start.

## 2. How long: expected hours

The one input is how long the gap is expected to run, `expected_hours`. If the
user gave it, use that; otherwise ask before arming.

**The ceiling is 9 pings, about 8 hours, on every model.** A one-hour cache
write costs 2x base input. A cache read costs `r` times base input and
refreshes the lifetime. Each ping reads the context **twice** (the tool call,
then the reply), so pinging beats one rewrite for at most `(2 - r) / (2r)`
pings: 9 at `r` = 0.1, the highest cache-read price on
[the pricing page](https://platform.claude.com/docs/en/about-claude/pricing)
in December 2026. Models that read for less could run longer, but few idle
waits do, and a price list per model goes stale. Context size cancels out of
the ratio: it sets how much a lapse costs, not how long pinging stays worth it.
If `expected_hours` is longer than 8, say so in one line, run 9 pings and let
the cache lapse.

## 3. Arm the watch

Call `ScheduleWakeup` with:

- `delaySeconds: 3300`
- `reason`: `keep-alive ping 1 of <M>`, nothing else: the user sees it
- `noop: false`
- `prompt`: the text below, with the section 1 command filled in

```
keep-alive ping 1 of <M>. In one message, run `<the section 1 command, as it ran>` and call ScheduleWakeup (delaySeconds 3300, this same prompt with the ping number raised by one, reason "keep-alive ping <N> of <M>", noop true). On ping <M>, run the script and schedule nothing. If ttl is not 1h, or cache_written is larger than cache_read, call ScheduleWakeup with stop true and say in one line that keep-alive stopped and why. Otherwise reply only "ok".
```

**Then write the pending question as the turn's final text**, in full: what is
being decided, the options, and what each one changes. Ask it in plain text,
**never as a button dialog**: an open dialog keeps the turn running, so no
ping can fire. Arm first and write the question after, because text written
before a tool call can be collapsed.

**A ping never mentions the pending work.** A topic name without the question
tells a returning user nothing; the question stays on screen above the pings.

Say once at start that pings draw on plan limits, and, when the gap is
overnight, that they fire only while the machine is awake and the client open.
Each ping runs the section 1 script: in a permission mode that asks before
commands, ask the user to allow it for this session, or the first ping waits
for approval and the cache lapses.

## 4. Stop on the next real message

When a real user message arrives, **call `ScheduleWakeup` with `stop: true`**
before doing anything else. A user message does not cancel a pending wakeup by
itself.

## Failure cases

| Situation | What to do |
|---|---|
| `ttl` is `5m` or `unknown`, or the script cannot run | Don't arm. Say why in one line. |
| `ScheduleWakeup` is not available | Say so and stop. |
| `expected_hours` wasn't given | Ask once before arming. |
| The turn ends with a dialog question, a merge confirmation included | Don't arm: an open dialog blocks the pings. |
| A ping finds `ttl` no longer `1h` (usage credits started), or more written than read (the cache had lapsed) | `stop: true`, and say so in one line. |
| A ping fails (a usage limit, say) | It cannot reschedule, so the watch ends and the cache lapses. Nothing to retry. |
| A real user message arrives while the watch is armed | `ScheduleWakeup` with `stop: true`, then answer. |
| `expected_hours` is longer than the ceiling | Say so in one line, run to the ceiling, then stop. |
| The user asks to keep pinging "just in case" during active work | Say in one line that every ping still costs real reads, so it only pays off across a genuine gap, then let them decide. |
