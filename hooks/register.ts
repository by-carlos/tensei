// Tensei's hooks module. The command hooks in hooks.json run beside it.

import type { Register } from 'claude-code'

import { noteDismiss, noteStart, watchCards } from './detach-cards'
import {
  KEEP_ALIVE_TAKEOVER,
  SELF_ARM_TOKENS,
  armKeepAlive,
  disarmKeepAlive,
  isBlockedOnUser,
  skillPingCount,
} from './keep-alive'
import { trimBashResult } from './output-trim'
import { FAIL_CLOSED, PrivacyCheck, bashOutput, isPersonasPath, judgeWrite, noteBashRead, notePersonasRead } from './privacy-check'
import { drawTerminalBanner, noteRun, noteScreen } from './terminal-banner'
import { ToolDeferral, keptFamilies, recordCalls, shouldDefer } from './tool-deferral'
import { UsageGate, judgeLaunch } from './usage-gate'

export const register: Register = on => {
  // The keep-alive skill's ping count, set when it asks for its first ping
  // this turn; the turn's end arms the module's own timer in its place.
  let pings: number | null = null
  // Whether the app's closing box marked this turn as blocked on the user.
  let isBlocked = false
  const gate = new UsageGate()
  const deferral = new ToolDeferral()
  const privacy = new PrivacyCheck()

  // Decide the conversation's tool deferral before its first request.
  on('session.start', async ($, e, next) => {
    await keptFamilies($, deferral)
    // A card proposed before a restart or reload is still awaited.
    await watchCards($)

    return next(e)
  })

  on('tool.describe', async ($, e, next) => {
    const result = await next(e)
    if (result.isDeferred === true || !shouldDefer(e.tool, await keptFamilies($, deferral))) return result

    return { ...result, isDeferred: true }
  })

  on('tool.call', async ($, e, next) => {
    deferral.called(e.tool)

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      disarmKeepAlive()
      pings = null
      isBlocked = false
      gate.startTurn()
    }

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.isMeta !== true && e.command === undefined) gate.userAnswered()

    return next(e)
  })

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    const result = await next(e)
    if (typeof result.deny !== 'string') gate.userAnswered()

    return result
  })

  on('tool.call', { tool: 'Agent' }, async ($, e, next) => {
    const refusal = await judgeLaunch($, gate, {
      tool: 'Agent',
      model: e.model,
      effort: e.effort,
      subagentType: e.subagent_type,
    })

    return refusal === null ? next(e) : { deny: refusal }
  })

  on('tool.call', { tool: 'Workflow' }, async ($, e, next) => {
    const refusal = await judgeLaunch($, gate, { tool: 'Workflow' })

    return refusal === null ? next(e) : { deny: refusal }
  })

  on('tool.call', { tool: 'ScheduleWakeup' }, async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)
    const count = skillPingCount(e)
    if (count === null) return next(e)
    pings = count

    return { deny: KEEP_ALIVE_TAKEOVER }
  })

  // A turn the closing box marks as blocked on the user keeps its cache warm.
  on('tool.call', { tool: 'mcp__ccd_turn__wrap_up' }, async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined && typeof result.deny !== 'string' && result.isError !== true) {
      isBlocked = isBlockedOnUser(e as { blocked?: unknown })
    }

    return result
  }).catch(($, e, next) => next(e))

  // Card sessions are moved to top level (detach-cards.ts).
  on('tool.call', { tool: 'mcp__ccd_session__start_session' }, async ($, e, next) => {
    const result = await next(e)
    if (e.agentId === undefined && typeof result.deny !== 'string' && result.isError !== true) {
      await noteStart($, e as never, result.text ?? '')
    }

    return result
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'mcp__ccd_session__dismiss_task' }, async ($, e, next) => {
    const result = await next(e)
    const taskId = (e as { task_id?: unknown }).task_id
    if (typeof result.deny !== 'string' && typeof taskId === 'string') await noteDismiss($, taskId)

    return result
  }).catch(($, e, next) => next(e))

  // A command in a terminal tab that stops at a prompt shows a banner (terminal-banner.tsx).
  on('tool.call', { tool: 'mcp__terminal__run_in_terminal' }, async ($, e, next) => {
    const result = await next(e)
    if (typeof result.deny !== 'string' && result.isError !== true) {
      await noteRun($, e as never, result.text ?? '')
    }

    return result
  })

  on('tool.call', { tool: 'mcp__terminal__read_terminal' }, async ($, e, next) => {
    const result = await next(e)
    if (typeof result.deny !== 'string') {
      await noteScreen($, (e as { tab_id?: unknown }).tab_id, result.isError === true ? null : (result.text ?? ''))
    }

    return result
  })

  on('tool.call', { tool: 'mcp__terminal__stop_terminal_tab' }, async ($, e, next) => {
    const result = await next(e)
    if (typeof result.deny !== 'string' && result.isError !== true) {
      await noteScreen($, (e as { tab_id?: unknown }).tab_id, null)
    }

    return result
  })

  on('ui.render', { component: 'AbovePrompt' }, drawTerminalBanner)

  // A read of the personas file, by any loop, marks the conversation.
  on('tool.call', { tool: 'Read' }, async ($, e, next) => {
    if (isPersonasPath(e.file_path)) await notePersonasRead($, privacy)

    return next(e)
  })

  // The persona privacy check fails closed once it has judged a write persona-derived.
  on('tool.call', { tool: ['Write', 'Edit', 'NotebookEdit'] }, async ($, e, next) => {
    const refused = await judgeWrite($, privacy, e)

    return refused === null ? next(e) : { deny: refused }
  }).catch(($, e, next) => (next.called || !privacy.wasJudged(e.tool_use_id) ? next(e) : { deny: FAIL_CLOSED }))

  // A Bash command counts as a read of the personas file when its output carries that file's text.
  on('tool.run', { tool: 'Bash' }, async ($, e, next) => {
    const result = await next(e)
    await noteBashRead($, privacy, e.command, bashOutput(result))

    return trimBashResult($, e.tool_use_id, result)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await recordCalls($, deferral)
    if (e.agentId === undefined) {
      gate.completeTurn()
      if (pings !== null) {
        await armKeepAlive($, { pings })
      } else if (isBlocked && e.reason === 'answer') {
        await armKeepAlive($, { minTokens: SELF_ARM_TOKENS })
      }
      pings = null
      isBlocked = false
    }

    return result
  })
}
