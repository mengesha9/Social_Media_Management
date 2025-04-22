"use client"

import { Button } from "@/components/ui/button"
import AnalyticsBodyGraph from "@/features/analytics-v2/body/analytics-body-graph"
import { cn } from "@/utils/ui/utils"
import { Filter } from "lucide-react"
import { useState } from "react"

export default function AnalyticsMetrics() {
  const [selectedDateRange, setSelectedDateRange] = useState(7)
  return (
    <div className="flex flex-col gap-4">
      <AnalyticsMetricsHeader
        selectedDateRange={selectedDateRange}
        setSelectedDateRange={setSelectedDateRange}
      />
      <AnalyticsMetricsBody selectedDateRange={selectedDateRange} />
    </div>
  )
}

function AnalyticsMetricsHeader({
  selectedDateRange,
  setSelectedDateRange,
}: {
  selectedDateRange: number
  setSelectedDateRange: (dateRange: number) => void
}) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="text-lg font-semibold">Agent traffic</h3>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-0 rounded-md border border-gray-100 bg-gray-50">
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] -ml-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 365
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(365)}
          >
            12 months
          </button>
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 30
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(30)}
          >
            30 days
          </button>
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] -mr-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 7
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(7)}
          >
            7 days
          </button>
          <button
            type="button"
            className={cn(
              "text-md -my-[1px] -mr-[1px] h-9 cursor-pointer rounded-md border px-4 py-1 font-medium",
              selectedDateRange === 1
                ? "border-gray-200 bg-white text-gray-900"
                : "border-transparent text-gray-700 hover:text-gray-900"
            )}
            onClick={() => setSelectedDateRange(1)}
          >
            24 hours
          </button>
        </div>
        <Button variant="outline" className="shadow-none">
          <Filter className="h-4 w-4" />
          Filter
        </Button>
      </div>
    </div>
  )
}

function AnalyticsMetricsBody({
  selectedDateRange,
}: {
  selectedDateRange: number
}) {
  console.log("Selected date range: ", selectedDateRange)

  return (
    <div className="grid grid-cols-12 gap-6 pb-6">
      <AnalyticsBodyGraph />
    </div>
  )
}
