"use client"

import React from "react"
import { CustomerSegment } from "./customer-segment"

export function RunningAgents() {
  return (
    <CustomerSegment
      title="Running Agents"
      description="Agents that are currently running"
      tooltip="Agents that are currently running"
      segment="running"
      badgeColor="bg-green-100 text-green-800"
      statusLabel="Running"
      additionalColumns={[
        {
          key: "agentName",
          label: "Agent Name",
          accessor: "agentName"
        }
      ]}
    />
  )
}
