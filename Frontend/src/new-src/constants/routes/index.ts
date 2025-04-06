export const agentRoutes = (agentId?: string) => {
  return {
    build: `/dashboard/agents/new-build?step=1`,
    modify: `/dashboard/agents/new-build?step=4${agentId ? `&agentId=${agentId}` : ""}`,
    analytics: `/dashboard/agents/analytics/${agentId}`,
  }
}
