import { Button } from "@/components/ui/button"
import { useState } from "react"
import {
  Legend,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts"

// Define the data structure for personality profiles
export type PersonalityProfile = {
  name: string
  data: Array<{
    domain: string
    score: number
    fullMark: number
  }>
  color: string
}

interface RadarChartCardProps {
  title: string
  enfpProfile: PersonalityProfile
  istjProfile: PersonalityProfile
}

export default function RadarChartCard({
  title = "Domain Radar Chart",
  enfpProfile,
  istjProfile,
}: RadarChartCardProps) {
  const [showComparison, setShowComparison] = useState(false)

  if (!enfpProfile || !istjProfile) {
    return null
  }

  // Prepare data for the chart
  const chartData = enfpProfile.data.map((item, index) => ({
    domain: item.domain,
    ENFP: item.score,
    ...(showComparison && { ISTJ: istjProfile.data[index].score }),
    fullMark: item.fullMark,
  }))

  return (
    <div className="flex h-full flex-col rounded-md border border-gray-200">
      <div className="flex items-center justify-between p-4">
        <h4 className="text-lg font-medium text-gray-900">{title}</h4>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setShowComparison(!showComparison)}
          >
            {showComparison ? "Hide ISTJ" : "Compare ISTJ"}
          </Button>
        </div>
      </div>
      <div className="-m-[1px] mt-0 flex flex-1 flex-col rounded-md border border-gray-200 p-4">
        <div className="w-full flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={chartData}>
              <PolarGrid
                gridType="polygon"
                radialLines={true}
                stroke="#e5e7eb"
                strokeWidth={1}
              />
              <PolarAngleAxis
                dataKey="domain"
                tick={{ fill: "#6b7280", fontSize: 12 }}
                className="font-medium"
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tickCount={6}
                tick={{ fill: "#9ca3af", fontSize: 10 }}
              />
              <Radar
                name="ENFP"
                dataKey="ENFP"
                stroke={enfpProfile.color}
                fill={enfpProfile.color}
                fillOpacity={0.3}
                strokeWidth={2}
              />
              {showComparison && (
                <Radar
                  name="ISTJ"
                  dataKey="ISTJ"
                  stroke={istjProfile.color}
                  fill={istjProfile.color}
                  fillOpacity={0.3}
                  strokeWidth={2}
                />
              )}
              <Legend
                wrapperStyle={{
                  paddingTop: "10px",
                  fontSize: "12px",
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(255, 255, 255, 0.95)",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  padding: "8px",
                  fontSize: "12px",
                }}
                formatter={(value: number) => `${value}%`}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}
