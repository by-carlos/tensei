import { describe, expect, test } from 'claude-code/testing'

import { UsageGate, costlyReason, fiveHourWindow, refusalText, resetText } from '../hooks/usage-gate'

const OPUS_MEDIUM = { model: 'claude-opus-5-5', effort: 'medium' }
const SONNET_MEDIUM = { model: 'claude-sonnet-5-5', effort: 'medium' }

describe('which launches are costly', () => {
  test('any workflow', () => {
    expect(costlyReason({ tool: 'Workflow' }, {}, 0)).not.toBeNull()
  })

  test('Opus from medium effort, Sonnet from high, Fable always', () => {
    expect(costlyReason({ tool: 'Agent', model: 'opus', effort: 'medium' }, {}, 1)).not.toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'opus', effort: 'low' }, {}, 1)).toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'sonnet', effort: 'high' }, {}, 1)).not.toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'sonnet', effort: 'medium' }, {}, 1)).toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'fable', effort: 'low' }, {}, 1)).not.toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'haiku', effort: 'max' }, {}, 1)).toBeNull()
  })

  test("a call that names no model or effort takes the session's", () => {
    expect(costlyReason({ tool: 'Agent' }, OPUS_MEDIUM, 1)).not.toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'inherit' }, SONNET_MEDIUM, 1)).toBeNull()
    expect(costlyReason({ tool: 'Agent', effort: 'high' }, SONNET_MEDIUM, 1)).not.toBeNull()
  })

  test("a fork runs on the session's model and effort whatever the call says", () => {
    expect(costlyReason({ tool: 'Agent', subagentType: 'fork', model: 'haiku', effort: 'low' }, OPUS_MEDIUM, 1)).not.toBeNull()
  })

  test('an effort that is no known level counts as not cheap', () => {
    expect(costlyReason({ tool: 'Agent', model: 'opus', effort: 4096 }, {}, 1)).not.toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'opus' }, {}, 1)).not.toBeNull()
  })

  test('the third agent in a turn, at any tier', () => {
    expect(costlyReason({ tool: 'Agent', model: 'haiku' }, {}, 2)).toBeNull()
    expect(costlyReason({ tool: 'Agent', model: 'haiku' }, {}, 3)).not.toBeNull()
  })
})

describe('reading the five-hour window', () => {
  test('picks five_hour and ignores the rest', () => {
    const limits = [
      { kind: 'seven_day', percentUsed: 95 },
      { kind: 'five_hour', percentUsed: 91.5, resetsAt: '2026-12-19T14:30:00Z' },
    ]
    expect(fiveHourWindow(limits)?.percentUsed).toBe(91.5)
    expect(fiveHourWindow([{ kind: 'seven_day', percentUsed: 95 }])).toBeNull()
    expect(fiveHourWindow([])).toBeNull()
  })

  test('says when it resets, in UTC and time left', () => {
    const now = Date.parse('2026-12-19T13:18:00Z')
    expect(resetText('2026-12-19T14:30:00Z', now)).toBe('resets at 14:30 UTC, in 1h 12m')
    expect(resetText('2026-12-19T13:30:00Z', now)).toBe('resets at 13:30 UTC, in 12m')
    expect(resetText(undefined, now)).toBe('reset time unknown')
    expect(resetText('not a date', now)).toBe('reset time unknown')
  })

  test('the refusal names the level, the reset and the three choices', () => {
    const text = refusalText({ percentUsed: 92, resetsAt: '2026-12-19T14:30:00Z' }, 'a workflow', Date.parse('2026-12-19T13:18:00Z'))
    expect(text).toContain('92%')
    expect(text).toContain('14:30 UTC')
    expect(text).toContain('wait for the reset, run anyway, or run cheaper')
  })
})

describe("the gate's turn state", () => {
  test('counts agent launches per turn, not workflows', () => {
    const gate = new UsageGate()
    gate.countLaunch('Agent')
    gate.countLaunch('Workflow')
    expect(gate.countLaunch('Agent')).toBe(2)
    gate.startTurn()
    expect(gate.countLaunch('Agent')).toBe(1)
  })

  test("an answer after a refusal lets launches through until that turn ends", () => {
    const gate = new UsageGate()
    gate.userAnswered()
    expect(gate.isPassing).toBe(false)
    gate.refused()
    gate.completeTurn()
    expect(gate.isPassing).toBe(false)
    gate.userAnswered()
    gate.startTurn()
    expect(gate.isPassing).toBe(true)
    gate.completeTurn()
    expect(gate.isPassing).toBe(false)
  })
})
