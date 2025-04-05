import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import React from "react"
import StandardInput from "@/components/custom/standard-input"
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import NoAgentsView from "./no-agents-view"
import AgentListClient from "./agent-list-client"

export default async function AgentsPage() {
  const { data, error } = await getUserInfo()
  if (!data || error) {
    notFound()
  }

  if (data.agents.length === 0) {
    return <NoAgentsView />
  }

  return <AgentListClient user={data} />
}
