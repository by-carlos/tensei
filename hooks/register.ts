// Tensei's hooks module. The command hooks in hooks.json run beside it.

import type { Register } from 'claude-code'

import { KEEP_ALIVE_TAKEOVER, armKeepAlive, disarmKeepAlive, skillPingCount } from './keep-alive'

export const register: Register = on => {
  // The keep-alive skill's ping count, set when it asks for its first ping
  // this turn; the turn's end arms the module's own timer in its place.
  let pings: number | null = null

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      disarmKeepAlive()
      pings = null
    }

    return next(e)
  })

  on('tool.call', { tool: 'ScheduleWakeup' }, async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const count = skillPingCount(e)
    if (count === null) return next(e)
    pings = count

    return { deny: KEEP_ALIVE_TAKEOVER }
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined && pings !== null) {
      const count = pings
      pings = null
      await armKeepAlive($, count)
    }

    return result
  })
}
