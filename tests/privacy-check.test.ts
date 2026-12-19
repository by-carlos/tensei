import { describe, expect, test } from 'claude-code/testing'

import {
  KEPT_SESSIONS,
  MARKER,
  PrivacyCheck,
  applyEdit,
  firstLine,
  isInside,
  isPersonaDerived,
  isPersonasPath,
  namesPersonas,
  normalizePath,
  parseSessions,
  refusal,
  withSession,
  type Write,
} from '../hooks/privacy-check'

const SCRATCH = '/tmp/scratch'

function write(change: Partial<Write> = {}): Write {
  return { tool: 'Write', path: `${SCRATCH}/notes.md`, newTextMarked: false, resultFirstLine: '# Notes', ...change }
}

describe('spotting a read of the personas file', () => {
  test('a path whose file is personas.md, in either separator and any case', () => {
    expect(isPersonasPath('/home/u/.claude/personas.md')).toBe(true)
    expect(isPersonasPath('C:\\Users\\u\\Personas.MD')).toBe(true)
    expect(isPersonasPath('personas.md')).toBe(true)
    expect(isPersonasPath('/repo/personas.md.bak')).toBe(false)
    expect(isPersonasPath('/repo/my-personas.md')).toBe(false)
  })

  test('a Bash command that names it anywhere', () => {
    expect(namesPersonas('cat /home/u/.claude/personas.md')).toBe(true)
    expect(namesPersonas('grep -n Sam PERSONAS.md')).toBe(true)
    expect(namesPersonas('ls /home/u/.claude')).toBe(false)
  })
})

describe('first lines and edits', () => {
  test('the first line drops a carriage return', () => {
    expect(firstLine(`${MARKER}\r\nbody`)).toBe(MARKER)
    expect(firstLine('')).toBe('')
  })

  test('an edit replaces the first match, or every match', () => {
    expect(applyEdit('a b a', 'a', 'x', false)).toBe('x b a')
    expect(applyEdit('a b a', 'a', 'x', true)).toBe('x b x')
    expect(applyEdit('a b', 'z', 'x', false)).toBe('a b')
  })

  test('a replacement with $ patterns is taken literally', () => {
    expect(applyEdit('a', 'a', '$&$&', false)).toBe('$&$&')
  })
})

describe('placing a path', () => {
  test('resolves dot parts and separators', () => {
    expect(normalizePath('/tmp/scratch/../x/./y.md')).toBe('/tmp/x/y.md')
    expect(normalizePath('C:\\Temp\\Scratch\\A.md')).toBe('c:/temp/scratch/a.md')
    expect(normalizePath('relative/a.md')).toBeNull()
  })

  test('inside means below the folder, not the folder or a sibling with its prefix', () => {
    expect(isInside(`${SCRATCH}/a.md`, SCRATCH)).toBe(true)
    expect(isInside(`${SCRATCH}/sub/a.md`, `${SCRATCH}/`)).toBe(true)
    expect(isInside(SCRATCH, SCRATCH)).toBe(false)
    expect(isInside('/tmp/scratch-other/a.md', SCRATCH)).toBe(false)
    expect(isInside(`${SCRATCH}/../repo/a.md`, SCRATCH)).toBe(false)
    expect(isInside('a.md', SCRATCH)).toBe(false)
  })
})

describe('what counts as persona-derived', () => {
  test('a marked new text, a marked result, or an earlier read of the personas file', () => {
    expect(isPersonaDerived(write(), false)).toBe(false)
    expect(isPersonaDerived(write({ newTextMarked: true }), false)).toBe(true)
    expect(isPersonaDerived(write({ resultFirstLine: MARKER }), false)).toBe(true)
    expect(isPersonaDerived(write(), true)).toBe(true)
  })
})

describe('refusing a persona-derived write', () => {
  test('a marked file goes through inside the scratch folder', () => {
    const marked = write({ newTextMarked: true, resultFirstLine: MARKER })
    expect(refusal(marked, false, SCRATCH, marked.path)).toBeNull()
    expect(refusal(marked, true, SCRATCH, marked.path)).toBeNull()
  })

  test('outside the scratch folder it is refused, naming the folder and the marker', () => {
    const marked = write({ path: '/repo/review.md', newTextMarked: true, resultFirstLine: MARKER })
    const text = refusal(marked, false, SCRATCH, marked.path)
    expect(text).toContain(SCRATCH)
    expect(text).toContain(MARKER)
  })

  test('a link out of the scratch folder is judged by where it lands', () => {
    const marked = write({ newTextMarked: true, resultFirstLine: MARKER })
    expect(refusal(marked, false, SCRATCH, '/repo/review.md')).not.toBeNull()
  })

  test('a scratch folder behind a link is matched by its real path too', () => {
    const marked = write({ path: '/tmp/scratch/a.md', newTextMarked: true, resultFirstLine: MARKER })
    expect(refusal(marked, false, SCRATCH, '/private/tmp/scratch/a.md', '/private/tmp/scratch')).toBeNull()
  })

  test('with no scratch folder every persona-derived write is refused', () => {
    const marked = write({ newTextMarked: true, resultFirstLine: MARKER })
    expect(refusal(marked, false, undefined, marked.path)).toContain('no scratch folder')
  })

  test('after a read of the personas file, an unmarked file is refused even in the scratch folder', () => {
    expect(refusal(write(), true, SCRATCH, write().path)).toContain(MARKER)
  })

  test('after a read, an edit whose result cannot be read says how to comply', () => {
    const edit = write({ tool: 'Edit', resultFirstLine: null })
    expect(refusal(edit, true, SCRATCH, edit.path)).toContain('Rewrite the whole file with Write')
  })

  test('after a read, a notebook is refused, pointing to a text file', () => {
    const notebook = write({ tool: 'NotebookEdit', path: `${SCRATCH}/a.ipynb`, resultFirstLine: null })
    expect(refusal(notebook, true, SCRATCH, notebook.path)).toContain('Markdown')
  })

  test('an edit that leaves the marker first goes through, even with an unmarked new text', () => {
    const edit = write({ tool: 'Edit', resultFirstLine: MARKER })
    expect(refusal(edit, true, SCRATCH, edit.path)).toBeNull()
  })
})

describe('remembering the read across a reload', () => {
  test('anything malformed reads as no sessions', () => {
    expect(parseSessions(undefined)).toEqual([])
    expect(parseSessions({ sessions: 'a' })).toEqual([])
    expect(parseSessions({ sessions: ['a', 2, 'b'] })).toEqual(['a', 'b'])
  })

  test('a session goes last once, and the oldest are dropped', () => {
    expect(withSession(['a', 'b'], 'a')).toEqual(['b', 'a'])
    const many = Array.from({ length: KEPT_SESSIONS }, (_, i) => `s${i}`)
    const kept = withSession(many, 'new')
    expect(kept.length).toBe(KEPT_SESSIONS)
    expect(kept[0]).toBe('s1')
    expect(kept[KEPT_SESSIONS - 1]).toBe('new')
  })
})

describe('failing closed', () => {
  test('a judged call is remembered once, then forgotten', () => {
    const check = new PrivacyCheck()
    check.judged.add('call-1')
    expect(check.wasJudged('call-1')).toBe(true)
    expect(check.wasJudged('call-1')).toBe(false)
    expect(check.wasJudged('call-2')).toBe(false)
  })
})
