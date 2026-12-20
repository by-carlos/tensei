import { describe, expect, test } from 'claude-code/testing'

import {
  HEAD_LINES,
  TAIL_LINES,
  TRIM_LINES,
  fullOutput,
  needsTrim,
  outputPath,
  splitLines,
  trimRecord,
  trimText,
} from '../hooks/output-trim'

const PATH = '/scratch/bash-output/toolu_1.txt'

function lines(count: number, prefix = 'line'): string {
  return Array.from({ length: count }, (_, i) => `${prefix} ${i + 1}`).join('\n') + '\n'
}

describe('counting lines', () => {
  test('a final newline adds no line', () => {
    expect(splitLines('a\nb\n')).toEqual(['a', 'b'])
    expect(splitLines('a\nb')).toEqual(['a', 'b'])
    expect(splitLines('')).toEqual([])
  })
})

describe('trimming one stream', () => {
  test('keeps an output at the limit whole', () => {
    expect(trimText(lines(TRIM_LINES), PATH, 'stdout')).toBeNull()
  })

  test('cuts a longer one to its head and tail around the file path', () => {
    const text = trimText(lines(TRIM_LINES + 1), PATH, 'stdout') ?? ''
    const kept = text.split('\n')
    expect(kept.length).toBe(HEAD_LINES + 1 + TAIL_LINES)
    expect(kept[0]).toBe('line 1')
    expect(kept[HEAD_LINES - 1]).toBe(`line ${HEAD_LINES}`)
    expect(kept[HEAD_LINES]).toContain(PATH)
    expect(kept[HEAD_LINES]).toContain(`${TRIM_LINES + 1 - HEAD_LINES - TAIL_LINES} of ${TRIM_LINES + 1} stdout lines`)
    expect(kept[kept.length - 1]).toBe(`line ${TRIM_LINES + 1}`)
  })
})

describe('which results are trimmed', () => {
  test('a long stdout or stderr, each judged on its own', () => {
    expect(needsTrim({ stdout: lines(TRIM_LINES + 1), stderr: '' })).toBe(true)
    expect(needsTrim({ stdout: '', stderr: lines(TRIM_LINES + 1) })).toBe(true)
    expect(needsTrim({ stdout: lines(TRIM_LINES), stderr: lines(TRIM_LINES) })).toBe(false)
  })

  test('never an image or a command moved to the background', () => {
    expect(needsTrim({ stdout: lines(500), stderr: '', isImage: true })).toBe(false)
    expect(needsTrim({ stdout: lines(500), stderr: '', backgroundTaskId: 'b1' })).toBe(false)
  })

  test('a trimmed record keeps its other fields and a short stream whole', () => {
    const record = { stdout: lines(500), stderr: 'warning\n', interrupted: false }
    const trimmed = trimRecord(record, PATH)
    expect(trimmed.interrupted).toBe(false)
    expect(trimmed.stderr).toBe('warning\n')
    expect(trimmed.stdout).toContain(PATH)
    expect(trimmed.stdout).not.toContain('line 250')
  })
})

describe('the scratch file', () => {
  test('holds stdout, then stderr under its own heading', () => {
    expect(fullOutput({ stdout: 'out\n', stderr: '' })).toBe('out\n')
    expect(fullOutput({ stdout: 'out\n', stderr: 'err\n' })).toBe('out\n\n--- stderr ---\nerr\n')
  })

  test('is named for the call, in its own folder of the scratch folder', () => {
    expect(outputPath('/scratch/', 'toolu_1', 0)).toBe(PATH)
    expect(outputPath('/scratch', 'a/../b', 0)).toBe('/scratch/bash-output/a____b.txt')
    expect(outputPath('/scratch', undefined, 42)).toBe('/scratch/bash-output/call-42.txt')
  })
})
