// Tensei's output trimming, as code: when a Bash command's output runs past
// about 200 lines, the model reads the first and last lines and the path of a
// scratch file that holds the whole output, instead of every line. The full
// output stays one read away, so nothing is lost; the context only carries
// what is usually read.
//
// Each stream, stdout and stderr, is judged on its own. Only a plain answered
// result is trimmed: an error, an image, a command moved to the background, or
// a session with no scratch folder is left as it is. It is advisory and fails
// open: any error leaves the output whole.

import type { EngineInterface, ToolCallResult } from 'claude-code'

/** A stream longer than this many lines is trimmed. */
export const TRIM_LINES = 200

/** How many lines a trimmed stream keeps from its start, and from its end. */
export const HEAD_LINES = 60
export const TAIL_LINES = 60

/** The folder, under the session's scratch folder, that holds full outputs. */
export const OUTPUT_FOLDER = 'bash-output'

/** The lines of a text, without the empty one a final newline leaves. */
export function splitLines(text: string): string[] {
  const lines = text.split('\n')
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop()

  return lines
}

/**
 * The text cut to its head and tail around a line naming the file with all of
 * it, or null when it is short enough to keep whole.
 */
export function trimText(text: string, path: string, name: string): string | null {
  const lines = splitLines(text)
  if (lines.length <= TRIM_LINES) return null
  const cut = lines.length - HEAD_LINES - TAIL_LINES
  const marker =
    `[... ${cut} of ${lines.length} ${name} lines cut by Tensei's output trim; ` +
    `the full output is in ${path}: read or search it there ...]`

  return [...lines.slice(0, HEAD_LINES), marker, ...lines.slice(-TAIL_LINES)].join('\n')
}

/** Bash's record, the fields this trim reads. */
export type BashRecord = {
  stdout: string
  stderr: string
  isImage?: boolean
  backgroundTaskId?: string
}

/** Whether a record is one this trim may change, and long enough to. */
export function needsTrim(record: BashRecord): boolean {
  if (record.isImage === true || record.backgroundTaskId !== undefined) return false

  return splitLines(record.stdout).length > TRIM_LINES || splitLines(record.stderr).length > TRIM_LINES
}

/** What the scratch file holds: stdout, then stderr under its own heading. */
export function fullOutput(record: BashRecord): string {
  return record.stderr === '' ? record.stdout : `${record.stdout}\n--- stderr ---\n${record.stderr}`
}

/** The scratch file's path for one call. */
export function outputPath(scratchpadDir: string, toolUseId: string | undefined, now: number): string {
  const name = (toolUseId ?? `call-${now}`).replace(/[^A-Za-z0-9_-]/g, '_')

  return `${scratchpadDir.replace(/\/+$/, '')}/${OUTPUT_FOLDER}/${name}.txt`
}

/** The record with each long stream trimmed, pointing at `path`. */
export function trimRecord<R extends BashRecord>(record: R, path: string): R {
  return {
    ...record,
    stdout: trimText(record.stdout, path, 'stdout') ?? record.stdout,
    stderr: trimText(record.stderr, path, 'stderr') ?? record.stderr,
  }
}

/**
 * Trims one Bash call's answered result, writing the whole output to the
 * session's scratch folder first. Answers the result unchanged when there is
 * nothing to trim or anything fails.
 */
export async function trimBashResult(
  $: EngineInterface,
  toolUseId: string | undefined,
  result: ToolCallResult<'Bash'>,
): Promise<ToolCallResult<'Bash'>> {
  try {
    if (typeof result.deny === 'string' || result.isError === true) return result
    const record = result.result
    if (!needsTrim(record)) return result
    const { scratchpadDir } = await $.session.info()
    if (scratchpadDir === undefined || scratchpadDir === '') return result
    const path = outputPath(scratchpadDir, toolUseId, await $.clock.now())
    await $.fs.write(path, fullOutput(record))
    const trimmed = trimRecord(record, path)

    return result.context === undefined ? { result: trimmed } : { result: trimmed, context: result.context }
  } catch {
    return result
  }
}
