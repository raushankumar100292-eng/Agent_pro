/**
 * TaskExecutionService — the "Execute Test Prompt" flow.
 *
 *   User selects an Agent
 *     → Agent Registry (resolve agent + its connector)
 *     → Connector (Claude Code today)
 *     → Claude Code CLI
 *     → Result displayed to the user
 */
import { AgentRegistryService } from '../agent-registry/AgentRegistryService'
import { ConnectorService } from '../connector-hub/ConnectorService'
import { ActivityLogService } from '../activityLogService'
import type { ExecuteTestPromptInput, TaskExecutionResult } from '@/types/task'

export const TaskExecutionService = {
  async executeTestPrompt({ agentId, prompt }: ExecuteTestPromptInput): Promise<TaskExecutionResult> {
    const executedAt = new Date().toISOString()
    const agent = AgentRegistryService.get(agentId)

    if (!agent) {
      return {
        success: false, agentId, agentName: 'Unknown', connectorId: '', prompt,
        response: '', error: `Agent ${agentId} not found`, durationMs: 0, tokens: 0, executedAt,
      }
    }

    const connector = ConnectorService.resolveByName(agent.connector)
    if (!connector) {
      return {
        success: false, agentId, agentName: agent.name, connectorId: agent.connector, prompt,
        response: '', error: `No connector registered for "${agent.connector}"`, durationMs: 0, tokens: 0, executedAt,
      }
    }

    AgentRegistryService.updateStatus(agentId, 'busy')

    const result = await connector.execute(prompt)

    AgentRegistryService.updateStatus(agentId, result.success ? 'idle' : 'error')
    AgentRegistryService.touchLastActive(agentId)

    ActivityLogService.log({
      type: 'task_executed',
      message: result.success
        ? `"${agent.name}" executed a test prompt (${result.durationMs}ms)`
        : `"${agent.name}" execution failed: ${result.error}`,
      agentId,
    })

    return {
      success: result.success,
      agentId,
      agentName: agent.name,
      connectorId: connector.id,
      prompt,
      response: result.response,
      error: result.error,
      durationMs: result.durationMs,
      tokens: result.tokens,
      executedAt,
    }
  },
}
