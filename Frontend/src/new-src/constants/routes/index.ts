export const agentRoutes = (agentId?: string) => {
  return {
    build: `/dashboard/ai-agents/new-build?step=1`,
    modify: `/dashboard/ai-agents/new-build?step=4${agentId ? `&agentId=${agentId}` : ""}`,
    analytics: `/dashboard/ai-agents/analytics/${agentId}`,
  }
}
