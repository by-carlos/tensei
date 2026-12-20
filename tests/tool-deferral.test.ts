import { describe, expect, test } from 'claude-code/testing'

import {
  HISTORY_SESSIONS,
  KEPT_SESSIONS,
  ToolDeferral,
  chooseKept,
  decide,
  familyOf,
  parseRecord,
  shouldDefer,
  withSession,
  type RepoRecord,
} from '../hooks/tool-deferral'

/** A record of `count` earlier sessions, each calling the given families. */
function history(count: number, families: string[] = ['Bash']): RepoRecord {
  return { sessions: Array.from({ length: count }, (_, i) => ({ id: `s${i}`, families })) }
}

describe('tool families', () => {
  test('an MCP tool belongs to its server, a built-in to itself', () => {
    expect(familyOf('mcp__github__create_issue')).toBe('mcp__github')
    expect(familyOf('mcp__plugin_claude-platform_docs__search_docs')).toBe('mcp__plugin_claude-platform_docs')
    expect(familyOf('mcp__claude-in-chrome__navigate')).toBe('mcp__claude-in-chrome')
    expect(familyOf('WebFetch')).toBe('WebFetch')
  })
})

describe('reading the store', () => {
  test('anything malformed reads as an empty record', () => {
    expect(parseRecord(undefined)).toEqual({ sessions: [] })
    expect(parseRecord('x')).toEqual({ sessions: [] })
    expect(parseRecord({ sessions: 3 })).toEqual({ sessions: [] })
  })

  test('drops a malformed line and keeps the rest', () => {
    const record = parseRecord({
      sessions: [{ id: 'a', families: ['Bash'], kept: null }, { id: 2, families: [] }, { id: 'b', families: 'Bash' }, { id: 'c', families: [], kept: ['Read'] }],
    })
    expect(record).toEqual({
      sessions: [
        { id: 'a', families: ['Bash'], kept: null },
        { id: 'c', families: [], kept: ['Read'] },
      ],
    })
  })
})

describe('choosing what stays listed', () => {
  test('defers nothing with too little history', () => {
    expect(chooseKept(history(HISTORY_SESSIONS - 1), 'now')).toBeNull()
  })

  test('sessions that called no tool and the session itself do not count', () => {
    const record: RepoRecord = { sessions: [...history(HISTORY_SESSIONS - 1).sessions, { id: 'idle', families: [] }, { id: 'now', families: ['Bash'] }] }
    expect(chooseKept(record, 'now')).toBeNull()
  })

  test('keeps every family the last sessions used, and only those', () => {
    const record: RepoRecord = {
      sessions: [{ id: 'old', families: ['mcp__jira'] }, ...history(HISTORY_SESSIONS - 1).sessions, { id: 'last', families: ['mcp__github', 'WebFetch'] }],
    }
    expect(chooseKept(record, 'now')).toEqual(['Bash', 'WebFetch', 'mcp__github'])
  })

  test('a decision already stored for the session stands', () => {
    const record: RepoRecord = { sessions: [...history(HISTORY_SESSIONS, ['mcp__jira']).sessions, { id: 'now', families: [], kept: null }] }
    expect(decide(record, 'now')).toBeNull()
    const stored: RepoRecord = { sessions: [{ id: 'now', families: [], kept: ['Read'] }] }
    expect(decide(stored, 'now')).toEqual(['Read'])
  })
})

describe('which tools are deferred', () => {
  test('a family outside the kept list, unless it is a core tool', () => {
    const kept = ['Bash', 'mcp__github']
    expect(shouldDefer('mcp__jira__search', kept)).toBe(true)
    expect(shouldDefer('WebFetch', kept)).toBe(true)
    expect(shouldDefer('mcp__github__create_issue', kept)).toBe(false)
    expect(shouldDefer('Read', kept)).toBe(false)
    expect(shouldDefer('ToolSearch', kept)).toBe(false)
  })

  test('nothing without a decision', () => {
    expect(shouldDefer('mcp__jira__search', null)).toBe(false)
  })
})

describe('recording a session', () => {
  test('adds families to the session line and moves it last', () => {
    const record: RepoRecord = { sessions: [{ id: 'now', families: ['Bash'], kept: null }, { id: 'other', families: ['Read'] }] }
    const updated = withSession(record, 'now', { families: ['WebFetch', 'Bash'] })
    expect(updated.sessions).toEqual([
      { id: 'other', families: ['Read'] },
      { id: 'now', families: ['Bash', 'WebFetch'], kept: null },
    ])
  })

  test('stores a decision on a new line', () => {
    expect(withSession({ sessions: [] }, 'now', { kept: ['Bash'] })).toEqual({ sessions: [{ id: 'now', families: [], kept: ['Bash'] }] })
  })

  test('keeps only the newest lines', () => {
    const updated = withSession(history(KEPT_SESSIONS), 'now', { families: ['Bash'] })
    expect(updated.sessions.length).toBe(KEPT_SESSIONS)
    expect(updated.sessions[0]?.id).toBe('s1')
    expect(updated.sessions[KEPT_SESSIONS - 1]?.id).toBe('now')
  })

  test('calls are gathered by family until written', () => {
    const state = new ToolDeferral()
    state.called('mcp__github__create_issue')
    state.called('mcp__github__list_issues')
    state.called('Bash')
    expect(state.takePending().sort()).toEqual(['Bash', 'mcp__github'])
    expect(state.takePending()).toEqual([])
  })
})
