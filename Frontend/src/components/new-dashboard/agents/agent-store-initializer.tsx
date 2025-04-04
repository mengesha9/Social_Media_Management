"use client"

import { AgentTypes } from "@/new-src/new-actions/types"
import { useController } from "@/new-src/store/use-controller"
import { useEffect } from "react"

export default function AgentStoreInitializer({
  initialAgents,
  initialAgentStatus,
}: {
  initialAgents: AgentTypes.AgentSchema[]
  initialAgentStatus: AgentTypes.AgentStatusSchema
}) {
  const setInitialData = useController((state) => state.setInitialData)

  // Initialize store once on mount
  useEffect(() => {
    if (initialAgents && initialAgentStatus) {
      setInitialData(initialAgents, initialAgentStatus)
    }
  }, [initialAgents, initialAgentStatus, setInitialData])

  // This component doesn't render anything
  return null
}
