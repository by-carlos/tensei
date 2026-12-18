import { describe, expect, test } from 'claude-code/testing'

import { forkCeiling, readMultiplier, skillPingCount } from '../hooks/keep-alive'

describe('the keep-alive break-even ceiling', () => {
  test('reads each model at its cache-read price', () => {
    expect(readMultiplier('claude-opus-5-5')).toBe(0.05)
    expect(readMultiplier('claude-sonnet-5-5')).toBe(0.05)
    expect(readMultiplier('claude-fable-5-2')).toBe(0.025)
    expect(readMultiplier('claude-fable-5-1')).toBe(0.025)
    expect(readMultiplier('claude-haiku-5-5')).toBe(0.1)
    expect(readMultiplier('claude-opus-4-7')).toBe(0.1)
    expect(readMultiplier(undefined)).toBe(0.1)
  })

  test('stops one fork short of a one-hour rewrite', () => {
    expect(forkCeiling('claude-opus-5-5')).toBe(39)
    expect(forkCeiling('claude-sonnet-5-5')).toBe(39)
    expect(forkCeiling('claude-fable-5-2')).toBe(79)
    expect(forkCeiling('claude-haiku-5-5')).toBe(19)
  })

  test("the skill's ping count caps it; anything not positive is ignored", () => {
    expect(forkCeiling('claude-opus-5-5', 19)).toBe(19)
    expect(forkCeiling('claude-opus-5-5', 100)).toBe(39)
    expect(forkCeiling('claude-opus-5-5', 0)).toBe(39)
    expect(forkCeiling('claude-opus-5-5', Number.NaN)).toBe(39)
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
