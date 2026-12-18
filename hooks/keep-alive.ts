// Tensei's idle keep-alive, as code: keeps the main conversation's one-hour
// prompt cache warm while the session sits idle, so the next prompt reads the
// context from the cache instead of writing all of it again.
//
// The keep-alive skill still decides when to arm: the output style invokes it,
// it checks the cache and calls ScheduleWakeup for its first ping. This module
// refuses that call and takes over. At the turn's end it forks the
// conversation every 55 minutes with a one-word, tool-less question, which
// reads the cached prefix and renews its lifetime. The next turn disarms it.
// Where the module does not load, the skill's own pings run as before.
//
// A fork names no effort: on a model that takes effort as one setting of the
// whole request, a level other than the session's writes the whole
// conversation again, which is what the keep-alive exists to avoid.
//
// It stops at the break-even point: after as many forks as cost one rewrite of
// the conversation (`forkCeiling`), or the skill's own ping count if lower; on
// a cache that is already cold; or on a fork that got no answer. It never runs
// where nobody is watching, and fails open.
//
// Measured 2026-12-18: idle 2h12m, each timer fork read 190,124 cached tokens
// and wrote none, and the next real turn read 190,124 and wrote 16.

import type { EngineInterface } from 'claude-code'

/** Fifty-five minutes: inside the one-hour lifetime, with room for a late timer. */
export const KEEP_ALIVE_INTERVAL_MS = 55 * 60_000

export const KEEP_ALIVE_PROMPT =
  'Keep-alive check. You have no tools. Answer straight away, without thinking it over, with only: ok'

/** What the model reads in place of the skill's ScheduleWakeup result. */
export const KEEP_ALIVE_TAKEOVER =
  "Nothing was scheduled: Tensei's keep-alive module took over and keeps the cache warm in the " +
  'background until the next message. Write the pending question as the final text and end the turn.'

/** What a one-hour cache write costs, as a multiple of the base input price. */
const ONE_HOUR_WRITE = 2

/**
 * A model's cache-read price as a multiple of its base input price, from the
 * Claude pricing page as fetched 2026-12-18. Every model not named reads at
 * 0.1x; the write multipliers are the same on every model.
 */
export function readMultiplier(model: string | undefined): number {
  const id = (model ?? '').toLowerCase()
  if (/fable-5-[12]/.test(id)) return 0.025
  if (/(opus|sonnet)-5-5/.test(id)) return 0.05

  return 0.1
}

/**
 * How many forks cost less than one rewrite of the conversation: a fork is one
 * request and reads the context once at the read price, a rewrite writes it at
 * the one-hour price, so the keep-alive stops one fork short of the ratio. A
 * positive `limit` (the skill's ping count) caps it.
 */
export function forkCeiling(model: string | undefined, limit?: number): number {
  const ceiling = Math.round(ONE_HOUR_WRITE / readMultiplier(model)) - 1
  if (limit !== undefined && Number.isFinite(limit) && limit > 0) return Math.min(ceiling, Math.floor(limit))

  return ceiling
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

/** Cancels the timer, if one runs. Called as any main-loop turn starts. */
export function disarmKeepAlive(): void {
  armed?.cancel()
  armed = null
}

async function tick($: EngineInterface): Promise<void> {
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
  }
}

/**
 * Arms the timer at a main-loop turn's end, when someone is watching and the
 * cache lives for an hour. `pings` is the skill's ping count.
 */
export async function armKeepAlive($: EngineInterface, pings: number): Promise<void> {
  try {
    disarmKeepAlive()
    if ((await $.process.hookEnv()).CLAUDE_CODE_SESSION_ATTENDED !== '1') return
    if ((await $.session.usage()).promptCache?.ttl !== '1h') return
    const ceiling = forkCeiling(await $.session.model(), pings)
    const timer = $.clock.every(KEEP_ALIVE_INTERVAL_MS, () => void tick($))
    armed = { cancel: () => timer.cancel(), forks: 0, ceiling }
  } catch {
    disarmKeepAlive()
  }
}
