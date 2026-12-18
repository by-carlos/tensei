// Tensei's per-repository tool deferral, as code: tools a repository never
// calls should not cost every one of its sessions their full schemas. The
// module records which tool families each repository's sessions call, and at
// the start of a conversation it moves the families that none of that
// repository's last sessions used behind ToolSearch, where their schemas load
// only when the model asks for them.
//
// A family is an MCP server's tools (`mcp__<server>`) or one built-in tool,
// by its own name. A few core tools are never moved. It only ever defers: a
// deferred tool is still one ToolSearch away, and calling it records it, so
// the next conversation lists it again. The choice is made once per
// conversation and stored with that session's own record, so a reload or a
// compaction asks the same question and gets the same answer, and the prompt
// cache is never broken to change it. It is advisory and fails open: no
// repository, too little history, a malformed record or any error leaves the
// tools where the engine put them.

import type { EngineInterface } from 'claude-code'

/** How many of the repository's earlier sessions decide what stays listed. */
export const HISTORY_SESSIONS = 10

/** How many session records a repository keeps; the rest are dropped. */
export const KEPT_SESSIONS = HISTORY_SESSIONS * 2

/** Tools never deferred, whatever the history says. */
export const PINNED = new Set([
  'ToolSearch',
  'Bash',
  'Read',
  'Edit',
  'Write',
  'Glob',
  'Grep',
  'Agent',
  'Skill',
  'AskUserQuestion',
])

/** The store key prefix for one repository's record. */
export const STORE_PREFIX = 'tool-deferral:'

/** One session's line in a repository's record. */
export type SessionRecord = {
  id: string
  /** The tool families the session called. */
  families: string[]
  /**
   * The families its conversation kept listed, or null when it deferred
   * nothing (too little history). Absent until the session decided.
   */
  kept?: string[] | null
}

export type RepoRecord = { sessions: SessionRecord[] }

/** The family a tool belongs to: `mcp__<server>` for an MCP tool, else its name. */
export function familyOf(tool: string): string {
  const match = /^(mcp__.+?)__/.exec(tool)

  return match?.[1] ?? tool
}

function isStringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string')
}

/** A stored value read as a record; anything malformed reads as an empty one. */
export function parseRecord(value: unknown): RepoRecord {
  if (typeof value !== 'object' || value === null) return { sessions: [] }
  const sessions = (value as { sessions?: unknown }).sessions
  if (!Array.isArray(sessions)) return { sessions: [] }
  const kept: SessionRecord[] = []
  for (const item of sessions as unknown[]) {
    if (typeof item !== 'object' || item === null) continue
    const { id, families, kept: keptFamilies } = item as Record<string, unknown>
    if (typeof id !== 'string' || !isStringList(families)) continue
    const entry: SessionRecord = { id, families }
    if (keptFamilies === null || isStringList(keptFamilies)) entry.kept = keptFamilies
    kept.push(entry)
  }

  return { sessions: kept }
}

/**
 * The families a new conversation keeps listed, from the repository's
 * earlier sessions that called any tool: every family the last
 * `HISTORY_SESSIONS` of them used. Null, deferring nothing, while fewer than
 * that many exist.
 */
export function chooseKept(record: RepoRecord, sessionId: string, history = HISTORY_SESSIONS): string[] | null {
  const earlier = record.sessions.filter(s => s.id !== sessionId && s.families.length > 0)
  if (earlier.length < history) return null
  const used = new Set<string>()
  for (const session of earlier.slice(-history)) for (const family of session.families) used.add(family)

  return [...used].sort()
}

/** The conversation's decision: the one already stored for it, else a new one. */
export function decide(record: RepoRecord, sessionId: string): string[] | null {
  const own = record.sessions.find(s => s.id === sessionId)
  if (own !== undefined && own.kept !== undefined) return own.kept

  return chooseKept(record, sessionId)
}

/** Whether a tool moves behind ToolSearch under a decision. */
export function shouldDefer(tool: string, kept: readonly string[] | null): boolean {
  if (kept === null || PINNED.has(tool)) return false

  return !kept.includes(familyOf(tool))
}

/**
 * The record with this session's line updated: `kept` set when given, the
 * families added. A new line goes last, and the oldest lines past
 * `KEPT_SESSIONS` are dropped.
 */
export function withSession(
  record: RepoRecord,
  sessionId: string,
  change: { kept?: string[] | null; families?: Iterable<string> },
): RepoRecord {
  const sessions = record.sessions.filter(s => s.id !== sessionId)
  const own = record.sessions.find(s => s.id === sessionId) ?? { id: sessionId, families: [] }
  const families = new Set(own.families)
  for (const family of change.families ?? []) families.add(family)
  const updated: SessionRecord = { id: sessionId, families: [...families].sort() }
  const kept = change.kept !== undefined ? change.kept : own.kept
  if (kept !== undefined) updated.kept = kept
  sessions.push(updated)

  return { sessions: sessions.slice(-KEPT_SESSIONS) }
}

/**
 * The deferral's state for one loaded module: the decision once made, and the
 * families called since the last write to the store.
 */
export class ToolDeferral {
  /** The decision, by the session id it was made for. */
  decision: { sessionId: string; kept: Promise<string[] | null> } | null = null
  pending = new Set<string>()

  /** A tool was called. */
  called(tool: string): void {
    this.pending.add(familyOf(tool))
  }

  /** The families called since the last write, cleared. */
  takePending(): string[] {
    const families = [...this.pending]
    this.pending.clear()

    return families
  }
}

/** The repository's store key and the session's id, or null outside a repository. */
async function where($: EngineInterface): Promise<{ key: string; sessionId: string } | null> {
  const repo = await $.session.repo()
  if (repo === null || repo.root === '') return null

  return { key: `${STORE_PREFIX}${repo.root}`, sessionId: await $.session.id() }
}

/** Reads, changes and writes a repository's record, retrying on a race. */
async function updateRecord($: EngineInterface, key: string, change: (record: RepoRecord) => RepoRecord): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const held = await $.store.get(key, { isVersioned: true })
    const { isSet } = await $.store.set(key, change(parseRecord(held.value)), { ifVersion: held.version })
    if (isSet) return true
  }

  return false
}

/**
 * Decides from a repository's stored record and stores the decision with the
 * session's line. Null, deferring nothing, when it cannot be stored.
 */
export async function storeDecision($: EngineInterface, key: string, sessionId: string): Promise<string[] | null> {
  let kept: string[] | null = null
  const stored = await updateRecord($, key, record => {
    kept = decide(record, sessionId)

    return withSession(record, sessionId, { kept })
  })

  return stored ? kept : null
}

/** Adds families to the session's line in a repository's record. */
export async function storeFamilies($: EngineInterface, key: string, sessionId: string, families: string[]): Promise<void> {
  await updateRecord($, key, record => withSession(record, sessionId, { families }))
}

async function makeDecision($: EngineInterface): Promise<string[] | null> {
  const place = await where($)

  return place === null ? null : storeDecision($, place.key, place.sessionId)
}

/**
 * The conversation's decision, made once per session id and stored with it.
 * Null, deferring nothing, on any failure.
 */
export async function keptFamilies($: EngineInterface, state: ToolDeferral): Promise<string[] | null> {
  try {
    const sessionId = await $.session.id()
    if (state.decision === null || state.decision.sessionId !== sessionId) {
      state.decision = { sessionId, kept: makeDecision($).catch(() => null) }
    }

    return await state.decision.kept
  } catch {
    return null
  }
}

/** Writes the families called since the last write to this session's line. Fails quietly. */
export async function recordCalls($: EngineInterface, state: ToolDeferral): Promise<void> {
  if (state.pending.size === 0) return
  const families = state.takePending()
  try {
    const place = await where($)
    if (place === null) return
    await storeFamilies($, place.key, place.sessionId, families)
  } catch {
    // Advisory: a lost write only makes a later session list a tool it could have deferred.
  }
}
