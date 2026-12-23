/** A terminal tab in which Claude started a command. */
export type TerminalTab = {
  tabId: string
  title: string
  command: string
  /** The prompt on its last line, or null while it asks nothing. */
  asking: string | null
  /** The prompt the user pressed Hide on. */
  hidden: string | null
}

declare module 'claude-code' {
  interface PluginState {
    tensei: { terminalTabs: TerminalTab[] }
  }
}
