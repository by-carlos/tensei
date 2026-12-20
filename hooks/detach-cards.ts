// A session started from a card nests under the session that proposed it, and
// each turn it ends wakes that parent, billed on the parent's whole context.
// The module remembers each card this session proposes, watches for the card's
// session to appear, and moves it to top level. No model turn is involved.
// Sessions started directly stay nested: they are delegated work. It never
// archives anything: the app refuses that to a module on an SSH host.
//
// The cards are kept in the store, so one clicked after a restart or a reload
// is still moved. Any refusal or unreadable answer stops the watch and says so.

import type { EngineInterface } from 'claude-code'

export const START_TOOL = 'mcp__ccd_session__start_session'
export const DISMISS_TOOL = 'mcp__ccd_session__dismiss_task'
const LIST_TOOL = 'mcp__ccd_session_mgmt__list_sessions'
const DETACH_TOOL = 'mcp__ccd_session_mgmt__detach_session'

export const POLL_MS = 30_000

/** How long the app keeps an unstarted card. */
export const CARD_LIFETIME_MS = 7 * 24 * 60 * 60_000

export const STORE_PREFIX = 'detach-cards:'

export type Card = { title: string; name?: string; taskId?: string; at: number }

export type Cards = {
  pending: Card[]
  /** Sessions this one started directly. */
  direct: string[]
}

export const EMPTY_CARDS: Cards = { pending: [], direct: [] }

export type LinkedSession = {
  sessionId: string
  title?: string
  name?: string
  nestedUnder?: string
  startedBy?: string
}

export type StartInput = { initiation?: unknown; title?: unknown; name?: unknown; proposal_id?: unknown }

/** What one start_session call, answered with `text`, changes. */
export function afterStart(cards: Cards, input: StartInput, text: string, now: number): Cards {
  if ((input.initiation === 'own_initiative' || input.initiation === 'offer') && typeof input.title === 'string') {
    const card: Card = { title: input.title, at: now }
    if (typeof input.name === 'string') card.name = input.name
    const taskId = /\btask_[0-9a-f]+\b/.exec(text)?.[0]
    if (taskId !== undefined) card.taskId = taskId

    return { ...cards, pending: [...cards.pending, card] }
  }
  if (input.initiation !== 'user_asked') return cards
  const id = /\blocal_[0-9a-f-]+/.exec(text)?.[0]

  return id === undefined ? cards : { ...cards, direct: [...cards.direct, id] }
}

export function dropTask(cards: Cards, taskId: string): Cards {
  return { ...cards, pending: cards.pending.filter(card => card.taskId !== taskId) }
}

export function livePending(cards: Cards, now: number): Cards {
  return { ...cards, pending: cards.pending.filter(card => now - card.at <= CARD_LIFETIME_MS) }
}

const matches = (card: Card, session: LinkedSession): boolean =>
  card.title === session.title || (card.name !== undefined && card.name === session.name)

/**
 * The card sessions still nested under this one. The list is this session's
 * family without itself, so a parent that is not listed is this session.
 */
export function cardsToDetach(sessions: LinkedSession[], cards: Cards): LinkedSession[] {
  const listed = new Set(sessions.map(session => session.sessionId))

  return sessions.filter(
    session =>
      session.nestedUnder !== undefined &&
      session.nestedUnder === session.startedBy &&
      !listed.has(session.nestedUnder) &&
      !cards.direct.includes(session.sessionId) &&
      cards.pending.some(card => matches(card, session)),
  )
}

/** The sessions in list_sessions' answer: a JSON array, then a note in prose. */
export function parseSessions(text: string): LinkedSession[] {
  if (text.startsWith('No other sessions')) return []
  const end = text.lastIndexOf('\n]')
  if (!text.startsWith('[') || end === -1) throw new Error('unreadable session list')

  return JSON.parse(text.slice(0, end + 2)) as LinkedSession[]
}

function parseCards(value: unknown): Cards {
  const held = value as Partial<Cards> | undefined

  return Array.isArray(held?.pending) && Array.isArray(held.direct) ? (held as Cards) : EMPTY_CARDS
}

async function updateCards($: EngineInterface, change: (cards: Cards) => Cards): Promise<Cards> {
  const key = STORE_PREFIX + (await $.session.id())
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const held = await $.store.get(key, { isVersioned: true })
    const next = change(parseCards(held.value))
    const { isSet } = await $.store.set(key, next, { ifVersion: held.version })
    if (isSet) return next
  }
  throw new Error('the card record would not save')
}

let timer: { cancel(): void } | null = null
let isTicking = false

export function stopWatch(): void {
  timer?.cancel()
  timer = null
}

async function callApp($: EngineInterface, input: Record<string, unknown>): Promise<string> {
  const answer = (await $.tool.call(input as never)) as { deny?: unknown; isError?: unknown; text?: unknown }
  if (typeof answer.deny === 'string') throw new Error(answer.deny)
  if (answer.isError === true || typeof answer.text !== 'string') throw new Error(String(answer.text ?? 'no answer'))

  return answer.text
}

/** One look: moves any card session that has appeared, and stops when none is awaited. */
export async function tick($: EngineInterface): Promise<void> {
  if (isTicking) return
  isTicking = true
  try {
    let cards = await updateCards($, held => livePending(held, Date.now()))
    if (cards.pending.length > 0) {
      const sessions = parseSessions(await callApp($, { tool: LIST_TOOL, linked: true }))
      for (const session of cardsToDetach(sessions, cards)) {
        await callApp($, { tool: DETACH_TOOL, session_id: session.sessionId })
        cards = await updateCards($, held => {
          const at = held.pending.findIndex(card => matches(card, session))

          return { ...held, pending: held.pending.filter((_, index) => index !== at) }
        })
      }
    }
    if (cards.pending.length === 0) stopWatch()
  } catch (error) {
    stopWatch()
    $.ui.toast(`Tensei could not move a card session to top level; detach it by hand. ${String(error)}`)
  } finally {
    isTicking = false
  }
}

/** Starts watching if a card is awaited. */
export async function watchCards($: EngineInterface): Promise<void> {
  try {
    const cards = await updateCards($, held => livePending(held, Date.now()))
    if (cards.pending.length === 0) return stopWatch()
    timer ??= $.clock.every(POLL_MS, () => void tick($))
  } catch {
    // A session start must never fail over this.
  }
}

export async function noteStart($: EngineInterface, input: StartInput, text: string): Promise<void> {
  await updateCards($, held => afterStart(held, input, text, Date.now()))
  await watchCards($)
}

export async function noteDismiss($: EngineInterface, taskId: string): Promise<void> {
  await updateCards($, held => dropTask(held, taskId))
  await watchCards($)
}
