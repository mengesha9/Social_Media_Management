import React from "react"
import AnalyticsPage from "@/features/analytics/analytics-page"
export default async function page({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  return <AnalyticsPage params={params} />
}
