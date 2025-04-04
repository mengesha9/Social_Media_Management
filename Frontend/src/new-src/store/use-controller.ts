import { AgentTypes } from "@/new-src/new-actions/types"
import { create } from "zustand"

interface UseController {
  isOperationInProgress: {
    status: boolean
    agentId: string | null
  }
  agents: AgentTypes.AgentSchema[]
  agentStatus: AgentTypes.AgentStatusSchema
  runningAgents: AgentTypes.AgentSchema[]
  setInitialData: (
    agents: AgentTypes.AgentSchema[],
    agentStatus: AgentTypes.AgentStatusSchema
  ) => void
  setIsOperationInProgress: (status: boolean, agentId: string | null) => void
  updateAgentStatus: (agentId: string, status: boolean) => void
  removeAgent: (agentId: string) => void
}

export const useController = create<UseController>((set) => ({
  isOperationInProgress: {
    status: false,
    agentId: null,
  },
  agents: [],
  agentStatus: {},
  runningAgents: [],
  setInitialData: (
    agents: AgentTypes.AgentSchema[],
    agentStatus: AgentTypes.AgentStatusSchema
  ) =>
    set({
      agents,
      agentStatus,
      runningAgents: agents.filter((agent) => agentStatus[agent.id]),
    }),
  setIsOperationInProgress: (status: boolean, agentId: string | null) =>
    set({ isOperationInProgress: { status, agentId } }),
  updateAgentStatus: (agentId: string, status: boolean) =>
    set((state) => {
      const newAgentStatus = {
        ...state.agentStatus,
        [agentId]: status,
      }
      return {
        agentStatus: newAgentStatus,
        runningAgents: state.agents.filter((agent) => newAgentStatus[agent.id]),
      }
    }),
  removeAgent: (agentId: string) =>
    set((state) => ({
      agents: state.agents.filter((agent) => agent.id !== agentId),
      agentStatus: Object.fromEntries(
        Object.entries(state.agentStatus).filter(([key]) => key !== agentId)
      ),
    })),
}))
