import { describe, expect, test } from 'claude-code/testing'

import {
  CARD_LIFETIME_MS,
  EMPTY_CARDS,
  afterStart,
  cardsToDetach,
  dropTask,
  livePending,
  noteStart,
  parseSessions,
  stopWatch,
  tick,
  type Cards,
  type LinkedSession,
} from '../hooks/detach-cards'

const ME = 'local_me'
const card = (change: Partial<LinkedSession> = {}): LinkedSession => ({
  sessionId: 'local_child',
  title: 'Run stage 3',
  name: 'run-stage-3',
  nestedUnder: ME,
  startedBy: ME,
  ...change,
})
const pending: Cards = { pending: [{ title: 'Run stage 3', taskId: 'task_ab12', at: 0 }], direct: [] }

describe('which starts are cards', () => {
  const answer = 'Proposed "Run stage 3" (task_id: task_ab12). The user sees a card.'

  test('a proposal and an offer are remembered with their task id', () => {
    for (const initiation of ['own_initiative', 'offer']) {
      const next = afterStart(EMPTY_CARDS, { initiation, title: 'Run stage 3' }, answer, 5)
      expect(next.pending).toEqual([{ title: 'Run stage 3', taskId: 'task_ab12', at: 5 }])
    }
  })

  test('a direct start is not a card, and its session is never moved', () => {
    const next = afterStart(EMPTY_CARDS, { initiation: 'user_asked', title: 'x' }, 'Started local_abc-123 (x).', 5)
    expect(next.pending).toEqual([])
    expect(next.direct).toEqual(['local_abc-123'])
  })

  test('the call that starts an already proposed card changes nothing', () => {
    expect(afterStart(pending, { proposal_id: 'task_ab12' }, 'Started local_child.', 9)).toEqual(pending)
  })

  test('a dismissed card is forgotten, and so is an expired one', () => {
    expect(dropTask(pending, 'task_ab12').pending).toEqual([])
    expect(livePending(pending, CARD_LIFETIME_MS).pending).toEqual(pending.pending)
    expect(livePending(pending, CARD_LIFETIME_MS + 1).pending).toEqual([])
  })
})

describe('which listed sessions are moved', () => {
  test('a card session nested under this one', () => {
    expect(cardsToDetach([card()], pending)).toEqual([card()])
  })

  test('matched by name when the title changed', () => {
    const named: Cards = { pending: [{ title: 'Run stage 3', name: 'run-stage-3', at: 0 }], direct: [] }
    expect(cardsToDetach([card({ title: 'Renamed' })], named)).toHaveLength(1)
  })

  test("not another session's child, a moved one, a direct start or another title", () => {
    const parent: LinkedSession = { sessionId: 'local_parent', title: 'p' }
    const sibling = card({ nestedUnder: 'local_parent', startedBy: 'local_parent' })
    expect(cardsToDetach([parent, sibling], pending)).toEqual([])
    expect(cardsToDetach([card({ nestedUnder: undefined })], pending)).toEqual([])
    expect(cardsToDetach([card()], { ...pending, direct: ['local_child'] })).toEqual([])
    expect(cardsToDetach([card({ title: 'Other', name: 'other' })], pending)).toEqual([])
  })
})

describe('reading the session list', () => {
  test('the array ahead of the app note, and nothing when there is none', () => {
    const text = `${JSON.stringify([card()], null, 2)}\n\nOnly sessions on this session's [own] connection.`
    expect(parseSessions(text)).toEqual([card()])
    expect(parseSessions('No other sessions found.\n\nOnly sessions [here].')).toEqual([])
  })
})

/** The few engine calls the watch makes. */
function fakeEngine(answers: Record<string, { text?: string; deny?: string }>) {
  const store = new Map<string, unknown>()
  const calls: string[] = []
  const toasts: string[] = []
  let watching = false
  const $ = {
    session: { id: async () => 's1' },
    store: {
      get: async (key: string) => ({ value: store.get(key), version: 1 }),
      set: async (key: string, value: unknown) => {
        store.set(key, value)
        return { isSet: true }
      },
    },
    clock: {
      every: () => {
        watching = true
        return { cancel: () => void (watching = false) }
      },
    },
    tool: {
      call: async ({ tool }: { tool: string }) => {
        const name = tool.split('__')[2] as string
        calls.push(name)
        return answers[name] ?? { text: 'ok' }
      },
    },
    ui: { toast: (text: string) => void toasts.push(text) },
  }

  return { $: $ as never, calls, toasts, isWatching: () => watching }
}

describe('the watch', () => {
  const start = { initiation: 'own_initiative', title: 'Run stage 3' }

  test('moves the card session once, then stops', async () => {
    stopWatch()
    const app = fakeEngine({ list_sessions: { text: JSON.stringify([card()], null, 2) } })
    await noteStart(app.$, start, '(task_id: task_ab12)')
    expect(app.isWatching()).toBe(true)
    await tick(app.$)
    await tick(app.$)
    expect(app.calls).toEqual(['list_sessions', 'detach_session'])
    expect(app.isWatching()).toBe(false)
  })

  test('a refusal stops the watch and says so', async () => {
    stopWatch()
    const app = fakeEngine({ list_sessions: { deny: 'no' } })
    await noteStart(app.$, start, '(task_id: task_ab12)')
    await tick(app.$)
    expect(app.isWatching()).toBe(false)
    expect(app.toasts).toHaveLength(1)
  })

  test('keeps watching while the card is not started', async () => {
    stopWatch()
    const app = fakeEngine({ list_sessions: { text: 'No other sessions found.' } })
    await noteStart(app.$, start, '(task_id: task_ab12)')
    await tick(app.$)
    expect(app.isWatching()).toBe(true)
    stopWatch()
  })
})
