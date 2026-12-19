// Tensei's persona privacy check, as code: anything derived from the personas
// file (`personas.md`, the notes on real people) is written only to the
// session's scratch folder, with `<!-- daikenja:private -->` as its first line.
//
// A write to a file (Write, Edit, NotebookEdit) counts as persona-derived when
// its new text starts with the marker, when the file it leaves starts with the
// marker, or when `personas.md` was read earlier in the conversation (a Read of
// it, or a Bash command whose output carries its text), by the main loop or any
// subagent. That last signal lasts the rest of the conversation, so it also
// holds unrelated writes there. A persona-derived write is refused outside the
// scratch folder, and after a read of `personas.md` also when the file it
// leaves does not start with the marker.
//
// Unlike Tensei's other hooks, this one fails closed on a write it has already
// judged persona-derived: an error past that point refuses the write. Any
// earlier error lets the write through. Writes made by other means (a Bash
// redirect, an MCP tool) are not seen.

import type { EngineInterface } from 'claude-code'

/** The line a persona-derived file opens with. */
export const MARKER = '<!-- daikenja:private -->'

/** The name of the personas file. */
export const PERSONAS_FILE = 'personas.md'

/** The store key that lists the sessions which read the personas file. */
export const STORE_KEY = 'privacy-check:personas-read'

/** How many session ids the store keeps; the oldest are dropped. */
export const KEPT_SESSIONS = 50

/** What the model reads when an error refuses a write already judged persona-derived. */
export const FAIL_CLOSED =
  "Not written: Tensei's persona privacy check judged this write persona-derived and then failed. " +
  `Write it to the session's scratch folder, with \`${MARKER}\` as its first line.`

/** Whether a path names the personas file, in either separator and any case. */
export function isPersonasPath(path: string): boolean {
  const name = path.split(/[\\/]/).pop() ?? ''

  return name.toLowerCase() === PERSONAS_FILE
}

/** Whether a shell command names the personas file anywhere: the cheap first test. */
export function namesPersonas(command: string): boolean {
  return command.toLowerCase().includes(PERSONAS_FILE)
}

/** The paths a shell command names whose file is personas.md, as written. */
export function personasPaths(command: string): string[] {
  return [...command.matchAll(/[^\s'"`|;&<>()]*personas\.md(?![\w.-])/gi)].map(match => match[0])
}

/** A path from a command, resolved against the home folder and the working folder. */
export function resolvePath(path: string, cwd: string, home: string): string {
  const fromHome = /^(?:~|\$HOME|\$\{HOME\})([\\/].*)$/.exec(path)
  if (fromHome !== null) return `${home.replace(/[\\/]+$/, '')}${fromHome[1]}`
  if (path.startsWith('/') || /^[A-Za-z]:[\\/]/.test(path)) return path

  return `${cwd.replace(/[\\/]+$/, '')}/${path}`
}

/** The shortest line of the personas file that counts as quoted on its own. */
export const MIN_QUOTE = 16

/**
 * Whether a command's output carries the personas file's text: any of its
 * lines of `MIN_QUOTE` characters or more, or the whole text when it has none.
 */
export function quotesFile(output: string, fileText: string): boolean {
  const lines = fileText
    .split('\n')
    .map(line => line.trim())
    .filter(line => line.length >= MIN_QUOTE)
  if (lines.length === 0) {
    const whole = fileText.trim()

    return whole !== '' && output.includes(whole)
  }

  return lines.some(line => output.includes(line))
}

/**
 * Whether a command prints the personas file by a reading command: the
 * fallback when the file itself cannot be found to compare against.
 */
export function printsPersonas(command: string): boolean {
  return /(?:^|[;&|(]|\s)(?:cat|head|tail|less|more|bat|sed|awk|nl|tac|strings|xxd|od)\s[^;&|]*personas\.md/i.test(command)
}

/** A Bash call's output as the model read it, for the comparison. */
export function bashOutput(result: { deny?: string; isError?: true; text?: string; result?: unknown }): string {
  if (typeof result.deny === 'string') return ''
  if (typeof result.text === 'string') return result.text
  const record = result.result as { stdout?: unknown; stderr?: unknown } | undefined
  const stdout = typeof record?.stdout === 'string' ? record.stdout : ''
  const stderr = typeof record?.stderr === 'string' ? record.stderr : ''

  return `${stdout}\n${stderr}`
}

/** A text's first line, without a carriage return. */
export function firstLine(text: string): string {
  const line = text.split('\n', 1)[0] ?? ''

  return line.endsWith('\r') ? line.slice(0, -1) : line
}

/** Whether a text starts with the marker line. */
export function startsWithMarker(text: string): boolean {
  return firstLine(text) === MARKER
}

/**
 * The file's text after an Edit, as the Edit tool makes it: the first match
 * replaced, or every match with `replaceAll`. Unchanged when nothing matches,
 * since the tool then fails and writes nothing.
 */
export function applyEdit(original: string, oldText: string, newText: string, replaceAll: boolean): string {
  if (oldText === '' || !original.includes(oldText)) return original

  return replaceAll ? original.split(oldText).join(newText) : original.replace(oldText, () => newText)
}

/**
 * A path with its separators made `/` and its `.` and `..` parts resolved, or
 * null when it is not absolute (a POSIX root or a drive letter). A drive
 * path is lower-cased, since Windows ignores case.
 */
export function normalizePath(path: string): string | null {
  const slashed = path.replace(/\\/g, '/')
  const drive = /^[A-Za-z]:\//.exec(slashed)
  if (drive === null && !slashed.startsWith('/')) return null
  const root = drive === null ? '/' : drive[0].toLowerCase()
  const parts: string[] = []
  for (const part of slashed.slice(root.length).split('/')) {
    if (part === '' || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }
  const joined = root + parts.join('/')

  return drive === null ? joined : joined.toLowerCase()
}

/** Whether a path lies inside a folder (the folder itself does not count). */
export function isInside(path: string, folder: string): boolean {
  const file = normalizePath(path)
  const dir = normalizePath(folder)
  if (file === null || dir === null) return false
  const prefix = dir.endsWith('/') ? dir : `${dir}/`

  return file.startsWith(prefix) && file.length > prefix.length
}

/** One write, as the check judges it. */
export type Write = {
  tool: 'Write' | 'Edit' | 'NotebookEdit'
  path: string
  /** Whether the new text (content, new_string, new_source) starts with the marker. */
  newTextMarked: boolean
  /**
   * The first line of the file the write leaves, or null when it cannot be
   * known (an Edit of a file that cannot be read, any notebook).
   */
  resultFirstLine: string | null
}

/** Whether a write counts as persona-derived. */
export function isPersonaDerived(write: Write, personasRead: boolean): boolean {
  return personasRead || write.newTextMarked || write.resultFirstLine === MARKER
}

const COMPLY = `Write it to the session's scratch folder, with \`${MARKER}\` as the file's first line.`

/**
 * The refusal for a persona-derived write, or null when it may go ahead.
 * `scratch` is the session's scratch folder, `scratchReal` the same with its
 * links resolved, and `realPath` the path where the write really lands.
 */
export function refusal(
  write: Write,
  personasRead: boolean,
  scratch: string | undefined,
  realPath: string,
  scratchReal: string = scratch ?? '',
): string | null {
  const lead = "Not written: Tensei's persona privacy check."
  const why = personasRead
    ? `${PERSONAS_FILE} was read earlier in this conversation, so every file written from here on counts as persona-derived.`
    : `This file starts with \`${MARKER}\`, so it counts as persona-derived.`
  if (scratch === undefined || scratch === '') {
    return `${lead} ${why} This session has no scratch folder: keep the output in the conversation and write no file.`
  }
  if (!isInside(realPath, scratch) && !isInside(realPath, scratchReal)) {
    return `${lead} ${why} Persona-derived output never goes to the working folder or any repository. ${COMPLY} The scratch folder is ${scratch}.`
  }
  if (!personasRead || write.resultFirstLine === MARKER) return null
  if (write.tool === 'NotebookEdit') {
    return `${lead} ${why} A notebook cannot start with \`${MARKER}\`. Write a Markdown or text file instead. ${COMPLY}`
  }
  if (write.resultFirstLine === null) {
    return `${lead} ${why} The file's resulting first line could not be read. Rewrite the whole file with Write, its content opening with \`${MARKER}\`.`
  }

  return `${lead} ${why} The file it leaves must open with \`${MARKER}\` as its first line. ${COMPLY}`
}

/** A stored value read as a list of session ids; anything malformed reads as none. */
export function parseSessions(value: unknown): string[] {
  const sessions = (value as { sessions?: unknown } | null | undefined)?.sessions

  return Array.isArray(sessions) ? sessions.filter((id): id is string => typeof id === 'string') : []
}

/** The list with a session id added last, the oldest past `KEPT_SESSIONS` dropped. */
export function withSession(sessions: readonly string[], sessionId: string): string[] {
  return [...sessions.filter(id => id !== sessionId), sessionId].slice(-KEPT_SESSIONS)
}

/**
 * The check's state for one loaded module: the sessions known to have read
 * the personas file, and the calls already judged persona-derived, by their
 * call id, so an error on one of them refuses it.
 */
export class PrivacyCheck {
  read = new Set<string>()
  judged = new Set<string>()

  /** Whether a call was judged persona-derived; forgets it. */
  wasJudged(toolUseId: string): boolean {
    return this.judged.delete(toolUseId)
  }
}

/**
 * Notes that the session read the personas file: at once in the module, and
 * in the store so a reload of the module keeps it. A lost store write only
 * loses the note across a reload.
 */
export async function notePersonasRead($: EngineInterface, check: PrivacyCheck): Promise<void> {
  try {
    const sessionId = await $.session.id()
    check.read.add(sessionId)
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const held = await $.store.get(STORE_KEY, { isVersioned: true })
      const sessions = withSession(parseSessions(held.value), sessionId)
      const { isSet } = await $.store.set(STORE_KEY, { sessions }, { ifVersion: held.version })
      if (isSet) return
    }
  } catch {
    // The module's note stands; only a reload could forget the read.
  }
}

/**
 * Notes a Bash command as a read of the personas file when its output carries
 * that file's text. A command that only names the file (a grep for the name,
 * a `git log -- personas.md`) does not count. When no file it names can be
 * read to compare against, a reading command (`cat`, `head`, ...) on it counts;
 * an error falls back to that same test.
 */
export async function noteBashRead($: EngineInterface, check: PrivacyCheck, command: string, output: string): Promise<void> {
  if (!namesPersonas(command)) return
  try {
    const cwd = await $.session.cwd()
    const home = (await $.process.hookEnv()).HOME ?? ''
    let compared = false
    for (const path of personasPaths(command)) {
      const text = await readText($, resolvePath(path, cwd, home))
      if (text === null) continue
      compared = true
      if (quotesFile(output, text)) {
        await notePersonasRead($, check)

        return
      }
    }
    if (!compared && printsPersonas(command)) await notePersonasRead($, check)
  } catch {
    if (printsPersonas(command)) await notePersonasRead($, check)
  }
}

/** Whether the session read the personas file, from the module or the store. */
async function personasWasRead($: EngineInterface, check: PrivacyCheck, sessionId: string): Promise<boolean> {
  if (check.read.has(sessionId)) return true
  try {
    const found = parseSessions(await $.store.get(STORE_KEY)).includes(sessionId)
    if (found) check.read.add(sessionId)

    return found
  } catch {
    return false
  }
}

/** The file's text, or null when it cannot be read. */
async function readText($: EngineInterface, path: string): Promise<string | null> {
  try {
    return await $.fs.read(path)
  } catch {
    return null
  }
}

/**
 * Where a path really lands, symbolic links resolved: the file's own real
 * path, else its folder's with the name added, else the path as written.
 */
async function realPath($: EngineInterface, path: string): Promise<string> {
  const own = await $.fs.stat(path, { resolve: true }).catch(() => undefined)
  if (own?.realPath !== undefined) return own.realPath
  const cut = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  if (cut < 0) return path
  const dir = await $.fs.stat(path.slice(0, cut + 1), { resolve: true }).catch(() => undefined)
  if (dir?.realPath === undefined) return path

  return `${dir.realPath.replace(/[\\/]$/, '')}/${path.slice(cut + 1)}`
}

/** A file tool's call, the fields the check reads. */
export type WriteCall =
  | { tool: 'Write'; tool_use_id: string; file_path: string; content: string }
  | { tool: 'Edit'; tool_use_id: string; file_path: string; old_string: string; new_string: string; replace_all?: boolean }
  | { tool: 'NotebookEdit'; tool_use_id: string; notebook_path: string; new_source: string }

/** The write a call makes, its resulting first line read from disk where needed. */
async function describe($: EngineInterface, call: WriteCall): Promise<Write> {
  if (call.tool === 'Write') {
    return { tool: 'Write', path: call.file_path, newTextMarked: startsWithMarker(call.content), resultFirstLine: firstLine(call.content) }
  }
  if (call.tool === 'NotebookEdit') {
    return { tool: 'NotebookEdit', path: call.notebook_path, newTextMarked: startsWithMarker(call.new_source), resultFirstLine: null }
  }
  const original = await readText($, call.file_path)
  const result = original === null ? null : applyEdit(original, call.old_string, call.new_string, call.replace_all === true)

  return {
    tool: 'Edit',
    path: call.file_path,
    newTextMarked: startsWithMarker(call.new_string),
    resultFirstLine: result === null ? null : firstLine(result),
  }
}

/**
 * Judges one write: the refusal text, or null to let it run. Fails open until
 * the write is judged persona-derived; past that, an error throws with the
 * call recorded in `check.judged`, and the hook's `.catch` refuses it.
 */
export async function judgeWrite($: EngineInterface, check: PrivacyCheck, call: WriteCall): Promise<string | null> {
  let write: Write
  let personasRead: boolean
  try {
    const sessionId = await $.session.id()
    personasRead = await personasWasRead($, check, sessionId)
    write = await describe($, call)
    if (!isPersonaDerived(write, personasRead)) return null
  } catch {
    return null
  }
  check.judged.add(call.tool_use_id)
  const scratch = (await $.session.info()).scratchpadDir
  const scratchReal = scratch === undefined || scratch === '' ? scratch : await realPath($, scratch)
  const answer = refusal(write, personasRead, scratch, await realPath($, write.path), scratchReal)
  check.judged.delete(call.tool_use_id)

  return answer
}
