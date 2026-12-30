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

/** The footer button's setting: two pings, nine, or none. */
export type KeepAliveMode = 'normal' | 'long' | 'off'

export type KeepAliveView = {
  mode: KeepAliveMode
  /** The pings sent and allowed while the module's timer runs, else null. */
  timer: { sent: number; of: number } | null
}

declare module 'claude-code' {
  interface PluginState {
    tensei: { terminalTabs: TerminalTab[]; keepAlive: KeepAliveView }
  }
}
