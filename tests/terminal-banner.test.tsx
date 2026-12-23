import type { On } from 'claude-code'
import { describe, expect, test } from 'claude-code/testing'

import { promptOn } from '../hooks/terminal-banner'

const BAND = {
  plugin: 'tensei',
  component: 'AbovePrompt',
  props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 20, bodyColumns: 80 },
} as const

const RUN = 'mcp__terminal__run_in_terminal'
const READ = 'mcp__terminal__read_terminal'
const STOP = 'mcp__terminal__stop_terminal_tab'
const TITLE = /Your turn in the terminal/

describe('which screens stop at a prompt', () => {
  test('passwords, PINs, codes, yes/no and press Enter', () => {
    for (const line of [
      'Password:',
      '[sudo] password for me:',
      "root@host's password:",
      "Enter passphrase for key '/home/me/.ssh/id: a':",
      'Enter PIN for authenticator:',
      'Verification code:',
      'Do you want to continue? [Y/n]',
      'Overwrite? (y/N):',
      'Are you sure you want to continue connecting (yes/no/[fingerprint])?',
      'Press Enter to open https://example.com in your browser...',
      'Paste code here if prompted >',
    ]) {
      expect([line, promptOn(`$ some command\nearlier output\n${line} \n\n`)]).toEqual([line, line])
    }
  })

  test('nothing else, a prompt already answered included', () => {
    for (const screen of [
      '',
      'me@host:~/project$',
      'Password:\nsu: Authentication failure',
      'Do you want to continue? [Y/n] y',
      '  VITE ready\n  press h + enter to show help',
      'Compiled 12 files:',
      '12:01 updated password policy for 3 users',
      'spinning up:',
    ]) {
      expect([screen, promptOn(screen)]).toEqual([screen, null])
    }
  })
})

/** The app beneath the plugin: each run opens the next tab; a read answers its screen, or an error once it is gone. */
function fakeApp(on: On) {
  const app = { screens: {} as Record<string, string | undefined>, toasts: 0, calls: [] as string[] }
  on('ui.toast', () => {
    app.toasts += 1
    return { value: undefined }
  })
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
  on('tool.call', (_, e) => {
    app.calls.push(e.tool)
    const id = (e as { tab_id?: string }).tab_id ?? `c${Object.keys(app.screens).length + 1}`
    if (e.tool === RUN) app.screens[id] = ''
    const text = e.tool === RUN ? `{"tab_id":"${id}","cwd":"/x"}\nStarted in new terminal tab.` : app.screens[id]
    return text === undefined ? { result: 'no tab', text: 'no tab', isError: true } : { result: text, text }
  })

  return app
}

describe('the banner', () => {
  const run = ($: any, command: string, title?: string) => $.tool.call({ tool: RUN, command, title })
  const look = ($: any, tab_id?: string) => $.tool.call({ tool: READ, tab_id })
  const shows = async ($: any, pattern: RegExp, surface = 'desktop'): Promise<boolean> => {
    const ui = await $.ui.mount({ ...BAND, surface })
    const found = await ui.find({ type: 'Text', text: pattern })
    await ui.unmount()
    return found !== undefined
  }

  test('shows the tab, command and prompt on every surface, with one pop-up, until it is answered', async ($, on) => {
    const app = fakeApp(on)
    await run($, 'ssh me@host uptime', 'uptime check')
    await look($, 'c1')
    expect(await shows($, TITLE)).toBe(false)

    app.screens.c1 = '$ ssh me@host uptime\nPassword: '
    await look($, 'c1')
    await look($, 'c1')
    expect(app.toasts).toBe(1)
    for (const surface of ['desktop', 'vscode', 'mobile', 'terminal']) {
      for (const pattern of [TITLE, /uptime check/, /Password:/, /ssh me@host/]) {
        expect([surface, pattern.source, await shows($, pattern, surface)]).toEqual([surface, pattern.source, true])
      }
    }

    app.screens.c1 = 'Password: \nup 3 days'
    await look($, 'c1')
    expect(await shows($, TITLE)).toBe(false)
    expect(await shows($, /engine/)).toBe(true)
  })

  test('two waiting tabs are both shown, and answering one leaves the other', async ($, on) => {
    const app = fakeApp(on)
    await run($, 'sudo first')
    await run($, 'sudo second')
    app.screens = { c1: 'Password:', c2: 'Go on? [y/N]' }
    await look($, 'c1')
    await look($, 'c2')
    expect([await shows($, /sudo first/), await shows($, /sudo second/)]).toEqual([true, true])
    app.screens.c2 = 'Go on? [y/N] y'
    await look($, 'c2')
    expect([await shows($, /sudo first/), await shows($, /sudo second/)]).toEqual([true, false])
  })

  test('clears when the tab is stopped, or is gone', async ($, on) => {
    const app = fakeApp(on)
    for (const [id, end] of [['c1', 'stop'], ['c2', 'gone']] as const) {
      await run($, 'sudo id')
      app.screens[id] = 'Password:'
      await look($, id)
      expect(await shows($, TITLE)).toBe(true)
      if (end === 'stop') {
        await $.tool.call({ tool: STOP, tab_id: id } as never)
      } else {
        app.screens[id] = undefined
        await look($, id)
      }
      expect([end, await shows($, TITLE)]).toEqual([end, false])
    }
  })

  test('Hide lasts for that prompt; the next one shows again', async ($, on) => {
    const app = fakeApp(on)
    await run($, 'sudo id')
    app.screens.c1 = 'Password:'
    await look($, 'c1')
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
    await ui.press({ key: 'hide-terminal-banner' })
    await ui.unmount()
    await look($, 'c1')
    expect(await shows($, TITLE)).toBe(false)
    app.screens.c1 = 'Continue? [y/N]'
    await look($, 'c1')
    expect(await shows($, TITLE)).toBe(true)
  })

  test("the user's own tab shows nothing, and the module calls no tool of its own", async ($, on) => {
    const app = fakeApp(on)
    app.screens['0'] = 'Password:'
    await look($, '0')
    await look($)
    expect(await shows($, TITLE)).toBe(false)
    expect(app.calls).toEqual([READ, READ])
  })
})
