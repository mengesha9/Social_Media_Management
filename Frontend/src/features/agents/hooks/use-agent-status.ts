import { useState } from "react"
import { useAgentData } from "../api/use-agent"
import { AgentStatus } from "@/lib/types/agent"
import { createClient } from "@/lib/utils/supabase/client"

interface UseAgentStatusProps {
  agentId: string
}

export const useAgentStatus = ({ agentId }: UseAgentStatusProps) => {
  const [isUpdating, setIsUpdating] = useState(false)
  const { data: agentData, isLoading: isLoadingAgent } = useAgentData({
    id: agentId,
  })

  const onUpdateAgentStatus = async (agentConfig: { active: boolean }) => {
    if (!agentData) return

    setIsUpdating(true)
    try {
      const supabase = createClient()
      await supabase
        .from("agent_data")
        .update({
          status: {
            active: agentConfig.active,
            lastActive: new Date(),
          },
        })
        .eq("id", agentId)
    } catch (error) {
      console.error("Failed to update agent status:", error)
    } finally {
      setIsUpdating(false)
    }
  }

  const defaultState: AgentStatus = {
    active: agentData?.status.active ?? false,
    lastActive: agentData?.status.lastActive ?? new Date(),
    healthCheck: agentData?.status.healthCheck ?? new Date(),
    platformStatus: agentData?.status.platformStatus ?? {},
    runningState: agentData?.status.runningState ?? "stopped",
    platforms: agentData?.status.platforms ?? [],
  }

  return {
    agentStatus: defaultState,
    isLoading: isLoadingAgent || isUpdating,
    onUpdateAgentStatus,
  }
}
