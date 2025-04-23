import AnalyticsPage from "@/features/analytics-v2/analytics-page"
export default async function page({
  params,
}: {
  params: Promise<{ agent_id: string }>
}) {
  return <AnalyticsPage params={params} />
}
