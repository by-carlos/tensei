import { describe, expect, test } from 'claude-code/testing'

import {
  MAX_PINGS,
  SELF_ARM_TOKENS,
  armKeepAlive,
  disarmKeepAlive,
  isBlockedOnUser,
  pingLimit,
  skillPingCount,
  tick,
} from '../hooks/keep-alive'
import { register } from '../hooks/register'

describe('the ping limit', () => {
  test('is one number for every model, and the skill can only lower it', () => {
    expect(pingLimit()).toBe(MAX_PINGS)
    expect(pingLimit(3)).toBe(3)
    expect(pingLimit(19)).toBe(MAX_PINGS)
  })

  test('ignores a count that is not positive', () => {
    expect(pingLimit(0)).toBe(MAX_PINGS)
    expect(pingLimit(Number.NaN)).toBe(MAX_PINGS)
  })
})

describe("reading the skill's first ping", () => {
  test('takes the ping count from the first ping only', () => {
    expect(skillPingCount({ reason: 'keep-alive ping 1 of 19' })).toBe(19)
    expect(skillPingCount({ reason: 'keep-alive ping 2 of 19' })).toBeNull()
  })

  test('passes every other wake-up through', () => {
    expect(skillPingCount({ reason: 'watching CI run' })).toBeNull()
    expect(skillPingCount({ stop: true })).toBeNull()
    expect(skillPingCount({ reason: 'keep-alive ping 1 of 19', stop: true })).toBeNull()
  })
})

describe("reading the app's closing box", () => {
  test('only a box marked blocked waits on the user', () => {
    expect(isBlockedOnUser({ blocked: true })).toBe(true)
    expect(isBlockedOnUser({ blocked: false })).toBe(false)
    expect(isBlockedOnUser({})).toBe(false)
    expect(isBlockedOnUser({ blocked: 'true' })).toBe(false)
  })
})

/** A session that is attended, on a one-hour cache and large, unless told otherwise. */
function fakeEngine(change: { attended?: string; ttl?: string; tokens?: number; isWarm?: boolean } = {}) {
  let running = 0
  let forks = 0
  const store = new Map<string, unknown>()
  const $ = {
    process: { hookEnv: async () => ({ CLAUDE_CODE_SESSION_ATTENDED: change.attended ?? '1' }) },
    session: {
      id: async () => 'session',
      model: async () => 'claude-opus-5-6',
      messages: async () => [],
      usage: async () => ({
        context: { tokens: 'tokens' in change ? change.tokens : SELF_ARM_TOKENS },
        promptCache: { ttl: change.ttl ?? '1h', isWarm: change.isWarm ?? true },
      }),
    },
    model: {
      fork: async () => {
        forks += 1
        return { text: 'ok', usage: {} }
      },
    },
    clock: {
      now: async () => 0,
      every: () => {
        running += 1
        return { cancel: () => void (running -= 1) }
      },
    },
    storage: {
      get: async (key: string) => store.get(key),
      set: async (key: string, value: unknown) => void store.set(key, value),
    },
    log: { debug: () => {} },
  }

  return { $: $ as never, isArmed: () => running > 0, forks: () => forks }
}

describe('arming', () => {
  test('forks up to the limit, then stops', async () => {
    const app = fakeEngine()
    await armKeepAlive(app.$, { pings: 2 })
    expect(app.isArmed()).toBe(true)
    await tick(app.$)
    await tick(app.$)
    await tick(app.$)
    expect(app.forks()).toBe(2)
    expect(app.isArmed()).toBe(false)
  })

  test('a cold cache is not written again', async () => {
    const app = fakeEngine({ isWarm: false })
    await armKeepAlive(app.$)
    await tick(app.$)
    expect(app.forks()).toBe(0)
    expect(app.isArmed()).toBe(false)
  })

  test('needs a one-hour cache and someone watching', async () => {
    for (const change of [{ ttl: '5m' }, { attended: '0' }]) {
      const app = fakeEngine(change)
      await armKeepAlive(app.$)
      expect(app.isArmed()).toBe(false)
    }
  })

  test('checks the context size only when given a floor', async () => {
    const small = { tokens: SELF_ARM_TOKENS - 1 }
    const skill = fakeEngine(small)
    await armKeepAlive(skill.$, { pings: 9 })
    expect(skill.isArmed()).toBe(true)
    disarmKeepAlive()

    for (const change of [small, { tokens: undefined }]) {
      const app = fakeEngine(change)
      await armKeepAlive(app.$, { minTokens: SELF_ARM_TOKENS })
      expect(app.isArmed()).toBe(false)
    }
  })
})

type Handler = ($: never, e: never, next: (e: unknown) => Promise<unknown>) => Promise<unknown>

/** Runs the module's own handlers for an event, innermost answer given. */
function wiring() {
  const handlers: { event: string; tool?: unknown; run: Handler }[] = []
  register(((event: string, a: unknown, b?: unknown) => {
    const run = (b ?? a) as Handler
    handlers.push({ event, tool: b === undefined ? undefined : (a as { tool?: unknown }).tool, run })
    return { catch: () => {} }
  }) as never, {} as never)

  return async ($: never, event: string, e: Record<string, unknown>, answer: unknown = {}) => {
    const matching = handlers.filter(h => h.event === event && (h.tool === undefined || h.tool === e.tool))
    const run = (i: number, input: unknown): Promise<unknown> =>
      i === matching.length ? Promise.resolve(answer) : matching[i]!.run($, input as never, next => run(i + 1, next))

    return run(0, e)
  }
}

const WRAP_UP = 'mcp__ccd_turn__wrap_up'

describe("the module arming itself at a turn's end", () => {
  test('a turn blocked on the user arms it, and the next turn disarms it', async () => {
    const app = fakeEngine()
    const fire = wiring()
    await fire(app.$, 'turn.start', {})
    await fire(app.$, 'tool.call', { tool: WRAP_UP, blocked: true })
    expect(app.isArmed()).toBe(false)
    await fire(app.$, 'turn.complete', { reason: 'answer' })
    expect(app.isArmed()).toBe(true)
    await fire(app.$, 'turn.start', {})
    expect(app.isArmed()).toBe(false)
    await fire(app.$, 'turn.complete', { reason: 'answer' })
    expect(app.isArmed()).toBe(false)
  })

  test('nothing else does', async () => {
    const cases: [Record<string, unknown>, unknown, string][] = [
      [{ ask: 'Merge it?' }, {}, 'answer'],
      [{ blocked: true }, { deny: 'no' }, 'answer'],
      [{ blocked: true }, { isError: true }, 'answer'],
      [{ blocked: true }, {}, 'aborted'],
      [{ blocked: true, agentId: 'a1' }, {}, 'answer'],
    ]
    for (const [input, answer, reason] of cases) {
      const app = fakeEngine()
      const fire = wiring()
      await fire(app.$, 'turn.start', {})
      await fire(app.$, 'tool.call', { tool: WRAP_UP, ...input }, answer)
      await fire(app.$, 'turn.complete', { reason })
      expect(app.isArmed()).toBe(false)
    }
  })

  test('a small conversation is left alone', async () => {
    const app = fakeEngine({ tokens: SELF_ARM_TOKENS - 1 })
    const fire = wiring()
    await fire(app.$, 'turn.start', {})
    await fire(app.$, 'tool.call', { tool: WRAP_UP, blocked: true })
    await fire(app.$, 'turn.complete', { reason: 'answer' })
    expect(app.isArmed()).toBe(false)
  })

  test("the skill's own count wins when both ask", async () => {
    const app = fakeEngine()
    const fire = wiring()
    await fire(app.$, 'turn.start', {})
    await fire(app.$, 'tool.call', { tool: 'ScheduleWakeup', reason: 'keep-alive ping 1 of 1' })
    await fire(app.$, 'tool.call', { tool: WRAP_UP, blocked: true })
    await fire(app.$, 'turn.complete', { reason: 'answer' })
    await tick(app.$)
    await tick(app.$)
    expect(app.forks()).toBe(1)
    expect(app.isArmed()).toBe(false)
  })
})
