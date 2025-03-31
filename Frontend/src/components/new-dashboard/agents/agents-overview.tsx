import { DashboardMetrics } from "@/new-src/actions/types/overview"
import CardOverview from "../cards/card-overview"
import { LayoutContentCard } from "../layouts/layout-content"

export default function AgentsOverview({
  dashboardMetrics,
}: {
  dashboardMetrics: DashboardMetrics
}) {
  return (
    <LayoutContentCard variant="dark" className="flex flex-col gap-4">
      <h2 className="text-lg font-medium">Agents Overview</h2>
      <div className="grid grid-cols-2 gap-4">
        <div className="col-span-2">
          <CardOverview
            title="Total Interactions"
            number={dashboardMetrics.totalInteractions}
            changeRate={dashboardMetrics.agentsRateChange}
            changeRateStatus={dashboardMetrics.agentsRateChangeStatus}
            variant="large"
          />
        </div>
        <div className="col-span-1">
          <CardOverview
            title="Interaction Rate"
            number={dashboardMetrics.totalInteractions}
            numberType="amount"
            changeRate={dashboardMetrics.interactionRateChange}
            changeRateStatus={dashboardMetrics.rateChangeStatus}
          />
        </div>
        <div className="col-span-1">
          <CardOverview
            title="Uptime Rate"
            number={dashboardMetrics.uptimePercentage}
            numberType="percentage"
            changeRate={dashboardMetrics.uptimeRateChange}
            changeRateStatus={dashboardMetrics.uptimeRateChangeStatus}
          />
        </div>
      </div>
    </LayoutContentCard>
  )
}
