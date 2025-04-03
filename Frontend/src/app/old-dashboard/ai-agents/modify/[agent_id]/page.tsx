import React from "react"
import AgentModify from "@/features/agents/components/agent-modify"

interface Params {
  params: Promise<{ agent_id: string }>
}

const AgentModifyPage = ({ params }: Params) => {
  return <AgentModify params={params} mode="edit" />
}

export default AgentModifyPage
