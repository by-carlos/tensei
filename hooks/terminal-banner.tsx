// A command Claude runs in a terminal tab may stop and ask the user something,
// a password or a yes/no, and the desktop app does not open the Terminal panel
// for it. While such a tab waits, this shows a banner above the message box
// and, once per prompt, a pop-up. The link that opens the tab is the output
// style's "Your turn" line: a module's own call to open the panel is refused
// on an SSH host.
//
// It goes by the screen, not the command: each time Claude reads a tab, the
// module looks at the last line of what came back. It cannot read a tab by
// itself: in an SSH session Claude Code refuses a module's own terminal calls.
// So the style tells Claude to read a tab after starting it and while it waits.
// Where the terminal tools do not exist it does nothing, and it never changes
// a call or its result.

import { atom, read, update } from 'claude-code'
import type { EngineInterface, RenderElement, RenderInput } from 'claude-code'

import type { TerminalTab } from '../types'

const terminalTabs = atom({ plugin: 'tensei', key: 'terminalTabs' } as const, [])

/** Each matches to the line's end, so a line the user has typed on no longer counts. */
const PROMPTS = [
  /\b(?:password|passphrase|passcode|pin|otp|(?:verification|one-time|authentication) code)\b.*:$/i,
  /[[(]y(?:es)?\/n(?:o)?\b.{0,20}[\])]\s*[?:]?$/i,
  /^press (?:enter|return|any key)\b/i,
  /^paste\b.*[>:]$/i,
]

/** The prompt a screen stops at, or null. */
export function promptOn(screen: string): string | null {
  const last = screen.trimEnd().split('\n').at(-1)?.trim() ?? ''

  return last.length <= 200 && PROMPTS.some(prompt => prompt.test(last)) ? last : null
}

/** Notes a command the app has typed in a tab, from run_in_terminal's input and answer. */
export async function noteRun($: EngineInterface, input: { command?: unknown; title?: unknown }, answer: string): Promise<void> {
  try {
    const tabId = /"tab_id":\s*"([^"]+)"/.exec(answer)?.[1]
    if (typeof input.command !== 'string' || tabId === undefined) return
    const title = typeof input.title === 'string' ? input.title : tabId
    const tab: TerminalTab = { tabId, title, command: input.command.slice(0, 160), asking: null, hidden: null }
    await update($, terminalTabs, tabs => [...tabs.filter(held => held.tabId !== tabId), tab])
  } catch {
    // The command has already run; its result stands.
  }
}

/** Notes what a tab Claude started shows, or that it is gone (`screen` null). */
export async function noteScreen($: EngineInterface, tabId: unknown, screen: string | null): Promise<void> {
  try {
    const held = (await read($, terminalTabs)).find(tab => tab.tabId === tabId)
    if (held === undefined) return
    if (screen === null) return void (await update($, terminalTabs, tabs => tabs.filter(tab => tab.tabId !== tabId)))
    const asking = promptOn(screen)
    if (asking === held.asking) return
    await update($, terminalTabs, tabs =>
      tabs.map(tab => (tab.tabId === tabId ? { ...tab, asking, hidden: asking === null ? null : tab.hidden } : tab)),
    )
    if (asking !== null) $.ui.toast(`Your turn in the terminal: ${held.title}`, { timeoutMs: 10_000 })
  } catch {
    // Claude's read stands whatever happens to the banner.
  }
}

export async function drawTerminalBanner(
  $: EngineInterface,
  e: RenderInput<'AbovePrompt'>,
  next: (e: RenderInput<'AbovePrompt'>) => Promise<RenderElement>,
): Promise<RenderElement> {
  const waiting = (await read($, terminalTabs)).filter(tab => tab.asking !== null && tab.asking !== tab.hidden)
  if (waiting.length === 0 || e.props.hasSurvey) return next(e)

  const { Box, Button, Text } = $.ui.resolve(e)
  const hide = () => update($, terminalTabs, tabs => tabs.map(tab => ({ ...tab, hidden: tab.asking })))

  // Theme colors, so it follows light and dark mode.
  return (
    <Box flexDirection="column" gap={1} padding={1} borderStyle="round" borderColor="warning">
      {waiting.map(tab => (
        <Box key={tab.tabId} flexDirection="column">
          <Text bold color="warning">Your turn in the terminal: {tab.title}</Text>
          <Text dimColor wrap="truncate-end">{tab.command}</Text>
          <Text>It is asking: {tab.asking}</Text>
        </Box>
      ))}
      <Button key="hide-terminal-banner" label="Hide" onPress={hide} />
    </Box>
  )
}
