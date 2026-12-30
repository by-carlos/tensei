// The footer button, pressed through the engine: what it shows, and that a
// press really starts and stops the module's timer.

import type { On } from 'claude-code'
import { describe, expect, mock, test } from 'claude-code/testing'

const FOOTER = { plugin: 'tensei', component: 'SessionMode', props: { modes: [] } } as const
const INTERVAL = 55 * 60_000

/** The world beneath the plugin: an attended session on a one-hour cache. */
function world(on: On, tokens: number) {
  const clock = mock.clock(on)
  const app = { clock, forks: 0 }
  on('process.hookEnv', () => ({ value: { CLAUDE_CODE_SESSION_ATTENDED: '1' } }))
  on('session.usage', () => ({ value: { context: { tokens }, promptCache: { ttl: '1h', isWarm: true } } }) as never)
  on('model.fork', () => {
    app.forks += 1

    return { value: { isAnswered: true, text: 'ok', usage: {} } } as never
  })

  return app
}

for (const surface of ['terminal', 'desktop'] as const) {
  describe(`the keep-alive button on the ${surface}`, () => {
    test('a press moves the setting and the timer with it', async ($, on) => {
      const app = world(on, 150_000)
      const ui = await $.ui.mount({ ...FOOTER, surface })
      const label = async () => (await ui.find({ type: 'Button' }))?.props.label

      expect(await label()).toBe('Warm: 3h')

      // Long: armed at once.
      await ui.press({ key: 'keep-alive' })
      expect(await label()).toBe('Warm 0/9')
      await app.clock.advance(INTERVAL)
      expect([app.forks, await label()]).toEqual([1, 'Warm 1/9'])

      // Off: the timer is gone.
      await ui.press({ key: 'keep-alive' })
      expect(await label()).toBe('Warm: off')
      await app.clock.advance(3 * INTERVAL)
      expect(app.forks).toBe(1)

      // Normal: two pings, then it lets the cache lapse.
      await ui.press({ key: 'keep-alive' })
      expect(await label()).toBe('Warm 0/2')
      await app.clock.advance(3 * INTERVAL)
      expect([app.forks, await label()]).toEqual([3, 'Warm: 3h'])
      await ui.unmount()
    })

    test('a small conversation shows the setting and arms nothing', async ($, on) => {
      const app = world(on, 5_000)
      const ui = await $.ui.mount({ ...FOOTER, surface })

      await ui.press({ key: 'keep-alive' })
      expect((await ui.find({ type: 'Button' }))?.props.label).toBe('Warm: 9h')
      await app.clock.advance(3 * INTERVAL)
      expect(app.forks).toBe(0)
      await ui.unmount()
    })
  })
}
