"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
interface PersonalityProfile {
  name: string
  data: Array<{
    domain: string
    score: number
    fullMark: number
  }>
  color: string
}

// ENFP profile data
const enfpProfile: PersonalityProfile = {
  name: "ENFP",
  data: [
    { domain: "Social (E)", score: 85, fullMark: 100 },
    { domain: "Cognitive (N)", score: 90, fullMark: 100 },
    { domain: "Emotional (F)", score: 80, fullMark: 100 },
    { domain: "Flexibility (P)", score: 75, fullMark: 100 },
  ],
  color: "#8b5cf6", // Purple color for ENFP
}

// ISTJ profile data for comparison
const istjProfile: PersonalityProfile = {
  name: "ISTJ",
  data: [
    { domain: "Social (E)", score: 25, fullMark: 100 },
    { domain: "Cognitive (N)", score: 30, fullMark: 100 },
    { domain: "Emotional (F)", score: 35, fullMark: 100 },
    { domain: "Flexibility (P)", score: 20, fullMark: 100 },
  ],
  color: "#3b82f6", // Blue color for ISTJ
}

export default function DomainRadarChart() {
  const [showComparison, setShowComparison] = useState(false)

  // Prepare data for the chart
  const chartData = enfpProfile.data.map((item, index) => ({
    domain: item.domain,
    ENFP: item.score,
    ...(showComparison && { ISTJ: istjProfile.data[index].score }),
    fullMark: item.fullMark,
  }))

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="text-center text-2xl font-bold">
          {showComparison
            ? "ENFP vs ISTJ Domain Profile"
            : "ENFP Domain Profile"}
        </CardTitle>
        <div className="mt-4 flex justify-center">
          <Button
            variant={showComparison ? "primary" : "outline"}
            size="sm"
            onClick={() => setShowComparison(!showComparison)}
          >
            {showComparison ? "Hide Comparison" : "Compare with ISTJ"}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="h-[500px] w-full">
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
                tick={{ fill: "#6b7280", fontSize: 14 }}
                className="font-medium"
              />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 100]}
                tickCount={6}
                tick={{ fill: "#9ca3af", fontSize: 12 }}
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
                  paddingTop: "20px",
                  fontSize: "14px",
                }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(255, 255, 255, 0.95)",
                  border: "1px solid #e5e7eb",
                  borderRadius: "8px",
                  padding: "10px",
                }}
                formatter={(value: number) => `${value}%`}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>

        {/* Domain descriptions */}
        <div className="mt-8 space-y-6">
          {/* ENFP Descriptions */}
          <div>
            <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
              <div className="h-4 w-4 rounded-full bg-purple-500" />
              ENFP - The Campaigner
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Social (Extraversion)</span>
                </div>
                <p className="ml-5 text-gray-600">
                  Energy from external world and social interactions
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Cognitive (Intuition)</span>
                </div>
                <p className="ml-5 text-gray-600">
                  Focus on patterns, possibilities, and future potential
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Emotional (Feeling)</span>
                </div>
                <p className="ml-5 text-gray-600">
                  Decision-making based on values and personal impact
                </p>
              </div>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium">Flexibility (Perceiving)</span>
                </div>
                <p className="ml-5 text-gray-600">
                  Preference for adaptability and spontaneous approach
                </p>
              </div>
            </div>
          </div>

          {/* ISTJ Descriptions - Only show when comparison is active */}
          {showComparison && (
            <div>
              <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
                <div className="h-4 w-4 rounded-full bg-blue-500" />
                ISTJ - The Inspector
              </h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Social (Introversion)</span>
                  </div>
                  <p className="ml-5 text-gray-600">
                    Energy from solitude and internal reflection
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Cognitive (Sensing)</span>
                  </div>
                  <p className="ml-5 text-gray-600">
                    Focus on concrete facts, details, and present reality
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Emotional (Thinking)</span>
                  </div>
                  <p className="ml-5 text-gray-600">
                    Decision-making based on logic and objective analysis
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Flexibility (Judging)</span>
                  </div>
                  <p className="ml-5 text-gray-600">
                    Preference for structure, planning, and closure
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
