export type OrchestrationConfig = {
  flowId?: string
  flowType?: "single-step" | "multi-step" | "agent-workflow" | "chain"
  step?: number
  totalSteps?: number
  parentFlowId?: string
  branchId?: string
}

export type UserContext = {
  userId: string
  sessionId?: string
  organizationId?: string
  userTier?: string
  location?: string
  deviceType?: string
  additionalMetadata?: Record<string, any>
}



