import React from "react"
import AgentManagementClient from "./agent-management-client"
import { db } from "@squib/db"

export default async function AgentManagement() {
  await new Promise((resolve) => setTimeout(resolve, 1000))
  return (
    <AgentManagementClient
      data={Array.from({ length: 100 }, () => `agent ${Math.random()}`)}
    />
  )
}
