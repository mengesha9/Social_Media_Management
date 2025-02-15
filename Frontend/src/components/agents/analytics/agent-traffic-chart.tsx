"use client"
import SectionLayout from "@/components/layout/section-layout"
import { Button } from "@/components/ui/button"
import { ChartConfig, ChartContainer } from "@/components/ui/chart"
import { FilterIcon } from "lucide-react"
import { useState } from "react"
import { Bar, BarChart, ComposedChart, Line } from "recharts"
import PeriodSelector from "@/components/analytics/period-selector"
const chartPeriods = [
  { label: "12 months", value: "12mo" },
  { label: "30 days", value: "30d" },
  { label: "7 days", value: "7d" },
  { label: "24 hours", value: "24h" },
]

const chartConfig = {} satisfies ChartConfig

const exampleData = [
  { date: "2024-01-01", value: 100 },
  { date: "2024-01-02", value: 200 },
  { date: "2024-01-03", value: 300 },
  { date: "2024-01-04", value: 400 },
  { date: "2024-01-05", value: 500 },
  { date: "2024-01-06", value: 100 },
  { date: "2024-01-07", value: 200 },
  { date: "2024-01-08", value: 300 },
  { date: "2024-01-09", value: 400 },
  { date: "2024-01-10", value: 500 },
  { date: "2024-01-11", value: 100 },
  { date: "2024-01-12", value: 200 },
  { date: "2024-01-13", value: 300 },
  { date: "2024-01-14", value: 400 },
  { date: "2024-01-15", value: 500 },
  { date: "2024-01-16", value: 100 },
  { date: "2024-01-17", value: 200 },
  { date: "2024-01-18", value: 300 },
  { date: "2024-01-19", value: 400 },
  { date: "2024-01-20", value: 500 },
  { date: "2024-01-21", value: 100 },
  { date: "2024-01-22", value: 200 },
  { date: "2024-01-23", value: 300 },
  { date: "2024-01-24", value: 400 },
  { date: "2024-01-25", value: 500 },
  { date: "2024-01-26", value: 100 },
  { date: "2024-01-27", value: 200 },
  { date: "2024-01-28", value: 300 },
  { date: "2024-01-29", value: 400 },
  { date: "2024-01-30", value: 500 },
  { date: "2024-01-31", value: 100 },
]

const calculateMovingAverage = (data: typeof exampleData, window: number) => {
  return data.map((item, index) => {
    const start = Math.max(0, index - window + 1)
    const values = data.slice(start, index + 1).map((d) => d.value)
    const average = values.reduce((sum, val) => sum + val, 0) / values.length
    return { ...item, average }
  })
}

export default function AgentTrafficChart() {
  const [selectedPeriod, setSelectedPeriod] = useState(chartPeriods[0].value)

  const dataWithAverage = calculateMovingAverage(exampleData, 8)

  return (
    <SectionLayout flexDirection="column">
      <div className="flex justify-between items-center">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-medium">Agent traffic</h2>
          <span className="text-sm text-green-500 font-medium">+104%</span>
        </div>
        <div className="flex items-center gap-2">
          <PeriodSelector
            periods={chartPeriods}
            selectedPeriod={selectedPeriod}
            onPeriodChange={setSelectedPeriod}
          />
          <Button variant="outline">
            <FilterIcon /> Filters
          </Button>
        </div>
      </div>
      <ChartContainer config={chartConfig} className="max-h-64">
        <ComposedChart data={dataWithAverage}>
          <Bar dataKey="value" fill="#8884d8" radius={5} barSize={10} />
          <Line
            dataKey="average"
            stroke="#B692F6"
            strokeWidth={4}
            strokeDasharray="4 7"
            dot={false}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </ComposedChart>
      </ChartContainer>
    </SectionLayout>
  )
}
