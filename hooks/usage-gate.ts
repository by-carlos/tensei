// Tensei's usage-limit gate, as code: before a costly subagent or workflow
// launch, it reads the account's five-hour rate-limit window and refuses the
// launch at 90% or more, so the user chooses between waiting for the reset,
// running anyway, or running cheaper.
//
// Costly means any workflow; an agent on Opus at medium effort or higher, on
// Sonnet at high or higher, or on Fable at any effort; or the third agent
// launched in one turn. An agent that names no model or effort takes the
// session's, so those are read when the call leaves them out. An agent type
// whose own definition picks a cheaper model is still judged by the session's:
// the gate errs toward asking.
//
// After a refusal, the user's next answer (a typed prompt or an answered
// dialog) lets launches through until that turn ends: the gate only makes sure
// someone was asked. It is advisory and fails open: a missing reading, an
// account with no rate-limit windows, or any error lets the launch run.

import type { EngineInterface } from 'claude-code'

/** The share of the five-hour window at which the gate refuses. */
export const GATE_PERCENT = 90

/** The launch in one turn that counts as costly whatever its tier. */
export const COSTLY_LAUNCH_COUNT = 3

const EFFORT_RANK = { low: 0, medium: 1, high: 2, xhigh: 3, max: 4 } as const

export type Launch = {
  /** `Agent` or `Workflow`. */
  tool: string
  /** The call's `model`, as given; absent or `inherit` takes the session's. */
  model?: string
  /** The call's `effort`, as given; absent takes the session's. */
  effort?: string | number
  /** `fork` always runs on the session's model and effort. */
  subagentType?: string
}

export type Session = { model?: string; effort?: string }

/**
 * Why a launch is costly, in a few plain words, or null when it is not.
 * `launches` counts this turn's agent launches, this one included.
 */
export function costlyReason(launch: Launch, session: Session, launches: number): string | null {
  if (launch.tool === 'Workflow') return 'a workflow starts several agents'
  const isFork = launch.subagentType === 'fork'
  const given = isFork || launch.model === undefined || launch.model === 'inherit' ? undefined : launch.model
  const model = (given ?? session.model ?? '').toLowerCase()
  const effort = isFork || launch.effort === undefined ? session.effort : launch.effort
  // A number is a token budget, and an unknown level is not a cheap one.
  const rank = typeof effort === 'string' ? (EFFORT_RANK as Record<string, number | undefined>)[effort.toLowerCase()] ?? Infinity : Infinity
  const label = `${given ?? session.model ?? 'the session model'} at ${effort ?? 'the default'} effort`

  if (model.includes('fable')) return `${label}: any Fable launch is costly`
  if (model.includes('opus') && rank >= EFFORT_RANK.medium) return `${label}: Opus at medium effort or higher`
  if (model.includes('sonnet') && rank >= EFFORT_RANK.high) return `${label}: Sonnet at high effort or higher`
  if (launches >= COSTLY_LAUNCH_COUNT) return `agent launch ${launches} this turn: three or more count as costly`

  return null
}

export type Window = { percentUsed: number; resetsAt?: string }

/** The five-hour window, or null when the account reports none. */
export function fiveHourWindow(limits: readonly { kind: string; percentUsed: number; resetsAt?: string }[]): Window | null {
  const found = limits.find(limit => limit.kind === 'five_hour')

  return found === undefined || !Number.isFinite(found.percentUsed) ? null : found
}

/** When the window resets, as UTC clock time and time left, or a fallback. */
export function resetText(resetsAt: string | undefined, now: number): string {
  const at = resetsAt === undefined ? Number.NaN : Date.parse(resetsAt)
  if (!Number.isFinite(at)) return 'reset time unknown'
  const clock = new Date(at).toISOString().slice(11, 16)
  const minutes = Math.max(0, Math.round((at - now) / 60_000))
  const left = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`

  return `resets at ${clock} UTC, in ${left}`
}

/** What the model reads in place of the launch. */
export function refusalText(window: Window, reason: string, now: number): string {
  return (
    `Not launched: Tensei's usage-limit gate. The five-hour usage window is at ${window.percentUsed}% ` +
    `(${resetText(window.resetsAt, now)}), and this launch is costly (${reason}). ` +
    'Ask the user, with the reset time, whether to wait for the reset, run anyway, or run cheaper ' +
    '(a cheaper model, lower effort or fewer agents). Once they answer, a launch goes through until the turn ends.'
  )
}

/**
 * The gate's state across turns: how many agents this turn launched, and
 * whether a refusal waits on the user's answer.
 */
export class UsageGate {
  launches = 0
  /** `asked`: a refusal waits on the user. `answered`: they replied; launches pass until the turn ends. */
  override: 'none' | 'asked' | 'answered' = 'none'

  /** A main-loop turn starts. */
  startTurn(): void {
    this.launches = 0
  }

  /** The user typed a prompt or answered a dialog. */
  userAnswered(): void {
    if (this.override === 'asked') this.override = 'answered'
  }

  /** A main-loop turn ends: an answer's pass lasts one turn. */
  completeTurn(): void {
    if (this.override === 'answered') this.override = 'none'
  }

  /** Counts an agent launch; answers this turn's count so far. */
  countLaunch(tool: string): number {
    if (tool === 'Agent') this.launches += 1

    return this.launches
  }

  get isPassing(): boolean {
    return this.override === 'answered'
  }

  refused(): void {
    this.override = 'asked'
  }
}

/**
 * Judges one launch: the refusal text, or null to let it run. Fails open.
 */
export async function judgeLaunch($: EngineInterface, gate: UsageGate, launch: Launch): Promise<string | null> {
  try {
    const launches = gate.countLaunch(launch.tool)
    if (gate.isPassing) return null
    const session: Session = {
      model: await $.session.model(),
      effort: (await $.process.hookEnv()).CLAUDE_EFFORT,
    }
    const reason = costlyReason(launch, session, launches)
    if (reason === null) return null
    const window = fiveHourWindow((await $.session.usage()).rateLimits)
    if (window === null || window.percentUsed < GATE_PERCENT) return null
    gate.refused()

    return refusalText(window, reason, await $.clock.now())
  } catch {
    return null
  }
}
