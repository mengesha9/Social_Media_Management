import React from "react"
import { useAgentBuild } from "@/context/build/agent-build-provider"

export default function BuildFormNav() {
  const { setStep, step } = useAgentBuild()

  return <div>Nav stuff for form here</div>
}
