import { useState } from "react"
import { useAgentData } from "../api/use-agent"
import { AgentStatus } from "@/lib/types/agent"
import { createClient } from "@/lib/utils/supabase/client"
import { toast } from "@/hooks/use-toast"
import useUser from "@/hooks/use-user"

interface UseAgentStatusProps {
  agentId: string
}

export const useAgentStatus = ({ agentId }: UseAgentStatusProps) => {
  const [isUpdating, setIsUpdating] = useState(false)
  const { data: agentData, isLoading: isLoadingAgent } = useAgentData({
    id: agentId,
  })
  const { user } = useUser()

  const stopAgent = async () => {
    if (!agentData || !user) return

    setIsUpdating(true)
    try {
      const response = await fetch(
        `http://localhost:8080/user/agent/${agentId}/stop`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-User-ID": user.id,
          },
        }
      )

      if (!response.ok) {
        throw new Error("Failed to stop agent")
      }

      // Update Supabase status
      const supabase = createClient()
      await supabase
        .from("agent_data")
        .update({
          status: {
            active: false,
            lastActive: new Date(),
            runningState: "stopped",
          },
        })
        .eq("id", agentId)

      toast({
        title: "Agent Stopped",
        description: "Agent has been stopped successfully",
      })
    } catch (error) {
      console.error("Failed to stop agent:", error)
      toast({
        title: "Error",
        description: "Failed to stop agent. Please try again.",
        variant: "destructive",
      })
    } finally {
      setIsUpdating(false)
    }
  }

  const onUpdateAgentStatus = async (agentConfig: { active: boolean }) => {
    if (!agentData) return

    if (!agentConfig.active) {
      await stopAgent()
      return
    }

    setIsUpdating(true)
    try {
      const supabase = createClient()
      await supabase
        .from("agent_data")
        .update({
          status: {
            active: agentConfig.active,
            lastActive: new Date(),
            runningState: agentConfig.active ? "running" : "stopped",
          },
        })
        .eq("id", agentId)
    } catch (error) {
      console.error("Failed to update agent status:", error)
      toast({
        title: "Error",
        description: "Failed to update agent status",
        variant: "destructive",
      })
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
    stopAgent,
  }
}
