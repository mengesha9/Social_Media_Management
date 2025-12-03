import { logger } from "@squib/logger"

export type OrchestrationConfig = {
  flowId: string
  flowType: "single-step" | "multi-step" | "agent-workflow" | "chain"
  step: number
  totalSteps?: number
  parentFlowId?: string
  branchId?: string
}

export class OrchestrationTracker {
  constructor(
    private trackMetadata: (requestId: number, metadata: Record<string, any>) => Promise<void>,
  ) {}

  async linkToFlow(requestId: number, config: OrchestrationConfig) {
    try {
      await this.trackMetadata(requestId, {
        flow_id: config.flowId,
        flow_type: config.flowType,
        step: config.step,
        total_steps: config.totalSteps,
        parent_flow_id: config.parentFlowId,
        branch_id: config.branchId,
        timestamp: new Date().toISOString(),
      })
    } catch (err) {
      logger.warn("[PromptLayer] linkToFlow failed", err)
    }
  }
}
