import React from "react"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import { AgentBuildProvider } from "./agent-build-provider"
import { getAgentInfo } from "@/fetches/agent/getAgentInfo"
export default async function AgentBuildInitServer({
  children,
  id,
}: {
  children: React.ReactNode
  id?: string
}) {
  const { data, error } = await getUserInfo()
  if (error || !data) {
    notFound()
  }
  let agent = undefined
  if (id) {
    if (!data.agents.find((agent) => agent.id === id)) {
      notFound()
    }
    let { data: agentInfo, error: agentInfoError } = await getAgentInfo(id)
    if (agentInfoError || !agentInfo) {
      notFound()
    }
    agent = agentInfo
  }
  return (
    <AgentBuildProvider initialAgent={agent} user={data}>
      {children}
    </AgentBuildProvider>
  )
}
