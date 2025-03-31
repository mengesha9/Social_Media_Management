"use client"

import React from "react"
import AgentBuild from "./agent-build"

interface AgentBuildContentProps {
  mode: "build" | "edit"
}

const AgentBuildContent: React.FC<AgentBuildContentProps> = ({ mode }) => {
  return <AgentBuild mode={mode} />
}

export default AgentBuildContent
