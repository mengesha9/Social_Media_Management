"use client"

import React from "react"
import Card from "../card"
import AgentHeader from "./agent-header"
import AgentBody from "./agent-body"
import AgentActions from "./agent-actions"
import { Agent } from "@/lib/types/dbFetches"

// Map of platform names to their display names
const platformNames: Record<string, string> = {
  twitter: "X",
  x: "X",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  discord: "Discord",
  telegram: "Telegram",
  instagram: "Instagram",
  slack: "Slack",
}

interface AgentCardProps {
  agent: Agent
  className?: string
  runningAgent: Agent | undefined
  canRunAnyAgent: boolean
}

const AgentCard = ({
  agent,
  className,
  runningAgent,
  canRunAnyAgent,
}: AgentCardProps) => {
  // Get the platform type for the label
  const platform = agent.clients[0] || "x"
  const platformName = platformNames[platform] || "AI"

  return (
    <Card
      className={className}
      theme="light"
      type="label"
      labelContent={`${platformName} Agent`}
    >
      <AgentHeader agent={agent} />
      <AgentBody agent={agent} />
      <AgentActions
        agent={agent}
        runningAgent={runningAgent}
        canRunAnyAgent={canRunAnyAgent}
      />
    </Card>
  )
}

export default AgentCard
