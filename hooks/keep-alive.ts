// Tensei's idle keep-alive, as code: keeps the main conversation's one-hour
// prompt cache warm while the session sits idle, so the next prompt reads the
// context from the cache instead of writing all of it again.
//
// It arms at the end of every turn that was answered on a large conversation,
// with no judgement about whether anyone is waiting: at most DEFAULT_PINGS
// pings, about three hours of cover. The footer button cycles that, the long
// setting (MAX_PINGS, about nine hours) and off. The keep-alive skill, typed
// by the user, arms it too: it checks the cache and calls ScheduleWakeup for
// its first ping, and the module refuses that call and takes over. At the
// turn's end it forks the conversation every 55 minutes with a one-word,
// tool-less question, which reads the cached prefix and renews its lifetime.
// The next turn disarms it. Where the module does not load, the skill's own
// pings run.
//
// A fork names no effort: on a model that takes effort as one setting of the
// whole request, a level other than the session's writes the whole
// conversation again, which is what the keep-alive exists to avoid.
//
// It stops after its ping count; on a
// cache that is already cold; or on a fork that got no answer. It never runs
// where nobody is watching, and fails open.
//
// Measured 2026-12-18: idle 2h12m, each timer fork read 190,124 cached tokens
// and wrote none, and the next real turn read 190,124 and wrote 16.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderElement, RenderInput } from 'claude-code'

import type { KeepAliveMode, KeepAliveView } from '../types'

const view = atom({ plugin: 'tensei', key: 'keepAlive' } as const, { mode: 'normal', timer: null } as KeepAliveView)

/** Fifty-five minutes: inside the one-hour lifetime, with room for a late timer. */
export const KEEP_ALIVE_INTERVAL_MS = 55 * 60_000

export const KEEP_ALIVE_PROMPT =
  'Keep-alive check. You have no tools. Answer straight away, without thinking it over, with only: ok'

/** What the model reads in place of the skill's ScheduleWakeup result. */
export const KEEP_ALIVE_TAKEOVER =
  "Nothing was scheduled: Tensei's keep-alive module took over and keeps the cache warm in the " +
  'background until the next message. Write the pending question as the final text and end the turn.'

/**
 * The pings one idle wait gets by default. Measured on five weeks of sessions
 * (December 2026): two cost little even when the user never comes back, and
 * most late returns fall inside them.
 */
export const DEFAULT_PINGS = 2

/**
 * The most pings in one idle wait, about nine hours, on every model. It is the
 * skill's break-even at the highest cache-read price, 0.1x the input price
 * ((2 - 0.1) / (2 * 0.1), its pings reading the context twice); a fork reads it
 * once, so forks stay well inside. No price per model is kept here: a list
 * went stale with every release.
 */
export const MAX_PINGS = 9

/** The context size, in tokens, from which the module arms itself. */
export const SELF_ARM_TOKENS = 100_000

/** The pings to run: the skill's count when it gives a usable one, never more than MAX_PINGS. */
export function pingLimit(pings?: number): number {
  if (pings === undefined || !Number.isFinite(pings) || pings < 1) return MAX_PINGS

  return Math.min(MAX_PINGS, Math.floor(pings))
}

/**
 * The skill's first ping, read from a ScheduleWakeup call: its ping count `M`
 * from the reason `keep-alive ping 1 of <M>`, or null for any other call.
 */
export function skillPingCount(input: { reason?: unknown; stop?: unknown }): number | null {
  if (input.stop === true || typeof input.reason !== 'string') return null
  const match = /^keep-alive ping 1 of (\d+)\b/.exec(input.reason.trim())

  return match === null ? null : Number(match[1])
}

type Armed = { cancel: () => void; forks: number; ceiling: number }

/** The one timer for the session; a module-level slot. */
let armed: Armed | null = null

/** The pings a button setting asks for, or null when it asks for none. */
export function pingsFor(mode: KeepAliveMode): number | null {
  return mode === 'off' ? null : mode === 'long' ? MAX_PINGS : DEFAULT_PINGS
}

/** The button's next setting. */
export function nextMode(mode: KeepAliveMode): KeepAliveMode {
  return mode === 'normal' ? 'long' : mode === 'long' ? 'off' : 'normal'
}

/** The button's text: the pings sent while a timer runs, else the setting. */
export function keepAliveLabel({ mode, timer }: KeepAliveView): string {
  if (timer !== null) return `Warm ${timer.sent}/${timer.of}`

  return mode === 'off' ? 'Warm: off' : mode === 'long' ? 'Warm: 9h' : 'Warm: 3h'
}

/** Writes the running timer where the button reads it, so it redraws. */
async function showTimer($: EngineInterface): Promise<void> {
  try {
    const timer = armed === null ? null : { sent: armed.forks, of: armed.ceiling }
    await update($, view, held => ({ ...held, timer }))
  } catch {
    // The label is stale; the pinging does not depend on it.
  }
}

async function readMode($: EngineInterface): Promise<KeepAliveMode> {
  try {
    return (await read($, view)).mode
  } catch {
    return 'normal'
  }
}

/** Disarms and says so on the button. */
export async function stopKeepAlive($: EngineInterface): Promise<void> {
  disarmKeepAlive()
  await showTimer($)
}

/** Cancels the timer, if one runs. */
export function disarmKeepAlive(): void {
  armed?.cancel()
  armed = null
}

/** One ping, or the end of the watch. */
export async function tick($: EngineInterface): Promise<void> {
  try {
    if (armed === null) return
    // A cache that went cold (the machine slept, say) would be written again
    // by the fork itself, for nobody.
    if ((await $.session.usage()).promptCache?.isWarm !== true) return disarmKeepAlive()
    if (armed.forks >= armed.ceiling) return disarmKeepAlive()
    armed.forks += 1
    const reply = await $.model.fork({ prompt: KEEP_ALIVE_PROMPT })
    if (!('usage' in reply) || reply.usage === undefined) disarmKeepAlive()
  } catch {
    disarmKeepAlive()
  } finally {
    await showTimer($)
  }
}

/**
 * Arms the timer at a main-loop turn's end, when someone is watching and the
 * cache lives for an hour. `pings` is the skill's ping count; `minTokens` the
 * context size below which it does not arm.
 */
export async function armKeepAlive(
  $: EngineInterface,
  { pings, minTokens = 0 }: { pings?: number; minTokens?: number } = {},
): Promise<void> {
  try {
    disarmKeepAlive()
    if ((await $.process.hookEnv()).CLAUDE_CODE_SESSION_ATTENDED !== '1') return
    const usage = await $.session.usage()
    if (usage.promptCache?.ttl !== '1h' || (usage.context.tokens ?? 0) < minTokens) return
    const timer = $.clock.every(KEEP_ALIVE_INTERVAL_MS, () => void tick($))
    armed = { cancel: () => timer.cancel(), forks: 0, ceiling: pingLimit(pings) }
  } catch {
    disarmKeepAlive()
  } finally {
    await showTimer($)
  }
}

/**
 * Arms at a main-loop turn's end: with the skill's count when it asked this
 * turn, else by the button's setting, on a large conversation and only after a
 * turn that was answered.
 */
export async function armAtTurnEnd(
  $: EngineInterface,
  { skillPings, reason }: { skillPings: number | null; reason: unknown },
): Promise<void> {
  if (skillPings !== null) return armKeepAlive($, { pings: skillPings })
  if (reason !== 'answer') return
  const pings = pingsFor(await readMode($))
  if (pings !== null) await armKeepAlive($, { pings, minTokens: SELF_ARM_TOKENS })
}

/** A press on the button: the next setting, in force at once. */
export async function pressKeepAlive($: EngineInterface): Promise<void> {
  try {
    const mode = nextMode(await readMode($))
    await update($, view, held => ({ ...held, mode }))
    const pings = pingsFor(mode)
    if (pings === null) await stopKeepAlive($)
    else await armKeepAlive($, { pings, minTokens: SELF_ARM_TOKENS })
  } catch {
    disarmKeepAlive()
  }
}

/** The button in the prompt footer, after whatever else is there. */
export async function drawKeepAlive(
  $: EngineInterface,
  e: RenderInput<'SessionMode'>,
  next: (e: RenderInput<'SessionMode'>) => Promise<RenderElement>,
): Promise<RenderElement> {
  const held = await read($, view)
  const { Box, Button } = $.ui.resolve(e)

  return h(
    Box,
    { gap: 'sm', alignItems: 'center' },
    await next(e),
    h(Button, {
      key: 'keep-alive',
      label: keepAliveLabel(held),
      variant: held.mode === 'long' ? 'primary' : 'secondary',
      onPress: () => pressKeepAlive($),
    }),
  )
}
