import ConfigClient from "@/features/agent-onboarding/configuration/config-client"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { notFound } from "next/navigation"
import React from "react"

export default async function page() {
  const { data, error } = await getUserInfo({ withOnboarding: true })
  if (error || !data) {
    console.error(error)
    return <div>Error</div>
  }
  if (!data.onboarding) {
    notFound()
  }
  return <ConfigClient user={data} />
}
