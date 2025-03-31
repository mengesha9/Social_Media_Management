export const agentRoutes = (agentId?: string) => {
  return {
    build: `/new-dashboard/agents/build`,
    modify: `/new-dashboard/agents/build${agentId ? `?agentId=${agentId}` : ""}`,
  }
}
