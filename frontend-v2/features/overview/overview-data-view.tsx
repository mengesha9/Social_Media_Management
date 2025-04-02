import { getAgentActions } from "@/fetches/agent/getAgentActions"
import { UserInfo } from "@/types/user"
import React from "react"
import { OverviewDataViewClient } from "./overview-data-view-client"

interface OverviewDataViewProps {
  user: UserInfo
}

export default async function OverviewDataView({
  user,
}: OverviewDataViewProps) {
  const { data, error } = await getAgentActions({
    userId: user.id,
    from: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
    to: new Date(),
    includeLastPeriod: true,
  })
  if (error || !data) {
    return <></>
  }
  return <OverviewDataViewClient user={user} recentActions={data} />
}
