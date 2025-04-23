"use client"

import { Button } from "@/components/ui/button"
import { TimeFilter } from "@/features/analytics-v2/analytics-content"
import AnalyticsBodyGraph from "@/features/analytics-v2/body/analytics-body-graph"
import { Filter } from "lucide-react"

interface AnalyticsMetricsProps {
  timeFilter: TimeFilter
}

export default function AnalyticsMetrics({ timeFilter }: AnalyticsMetricsProps) {
  return (
    <div className="flex flex-col gap-4">
      <AnalyticsMetricsHeader />
      <AnalyticsMetricsBody timeFilter={timeFilter} />
    </div>
  )
}

function AnalyticsMetricsHeader() {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold">Agent traffic</h3>
      <div className="flex items-center gap-2">
        <Button variant="outline" className="shadow-none">
          <Filter className="h-4 w-4" />
          Filter
        </Button>
      </div>
    </div>
  )
}

function AnalyticsMetricsBody({
  timeFilter,
}: {
  timeFilter: TimeFilter
}) {
  console.log("Selected time filter: ", timeFilter)

  return (
    <div className="grid grid-cols-12 gap-6 pb-6">
      <AnalyticsBodyGraph filter={timeFilter} />
    </div>
  )
}
