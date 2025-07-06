import React from "react"
import AgentManagementClient from "./agent-management-client"
import { db } from "@squib/db"

export default async function AgentManagement() {
  const allAgents = await db.query.elizaAgentTable.findMany({
    with: {
      user: true,
    },
  })
  if (!allAgents) {
    return <div>No agents found</div>
  }

  return <AgentManagementClient data={allAgents as any} />
}
