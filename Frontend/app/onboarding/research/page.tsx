import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import React from "react"

export default async function page() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.error(error)
    return <div>Error</div>
  }

  return <ResearchClient user={user} />
}
