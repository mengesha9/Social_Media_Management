import ResearchClient from "@/features/agent-onboarding/research/research-client"
import { fetchOnboardingProcess } from "@/mutations/onboarding/fetchOnboardingProcess"
import React from "react"

export default async function page() {
  const { data, error } = await fetchOnboardingProcess()

  if (error || !data) {
    console.error(error)
    return <div>Error</div>
  }

  return <ResearchClient data={data} />
}
