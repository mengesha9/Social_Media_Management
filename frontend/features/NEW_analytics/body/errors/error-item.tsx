import { AgentErrorInfo } from "@/types/agent"
import React from "react"

export default function ErrorItem({ error }: { error: AgentErrorInfo }) {
  return <div>{JSON.stringify(error)}</div>
}
