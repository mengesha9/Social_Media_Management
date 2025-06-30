"use client"
import { InferSelectModel, usersTable } from "@squib/db"
import { elizaAgentTable } from "@squib/db"
import React from "react"

interface AgentManagementClientProps {
  // data: InferSelectModel<typeof elizaAgentTable> & {
  //   user: InferSelectModel<typeof usersTable>
  // }[]
  data: string[]
}

export default function AgentManagementClient({
  data,
}: AgentManagementClientProps) {
  return (
    <div>
      {data.map((agent, index) => (
        <div key={`${agent}-${index}`}>{agent}</div>
      ))}
    </div>
  )
}
