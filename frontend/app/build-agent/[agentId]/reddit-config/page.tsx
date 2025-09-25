import React from "react"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import RedditConfig from "@/features/onboarding/reddit-config/reddit-config"

export default async function Page({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params
  const { data, error } = await getUserInfo()
  if (error || !data) return <div>Unauthorized</div>

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Reddit Config</h2>
      <RedditConfig agentId={agentId} />
    </div>
  )
}


