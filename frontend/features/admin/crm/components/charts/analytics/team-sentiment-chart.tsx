"use client"
import React from "react"
import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts"
import { InferSelectModel } from "@squib/db"
import { teamAnalyticsDailyTable } from "@squib/db"

type TeamAnalyticsDaily = InferSelectModel<typeof teamAnalyticsDailyTable>

interface TeamSentimentChartProps {
  data: TeamAnalyticsDaily[]
}

const COLORS = {
  positive: "#10b981", // green-500
  neutral: "#6b7280",  // gray-500
  negative: "#ef4444"  // red-500
}

export default function TeamSentimentChart({ data }: TeamSentimentChartProps) {
  // Calculate average sentiment across all days
  const avgSentiments = data.reduce(
    (acc, day) => {
      if (day.averageSentimentPositive !== null && day.averageSentimentPositive !== undefined && !isNaN(day.averageSentimentPositive)) {
        acc.positive += day.averageSentimentPositive
        acc.positiveCount++
      }
      if (day.averageSentimentNeutral !== null && day.averageSentimentNeutral !== undefined && !isNaN(day.averageSentimentNeutral)) {
        acc.neutral += day.averageSentimentNeutral
        acc.neutralCount++
      }
      if (day.averageSentimentNegative !== null && day.averageSentimentNegative !== undefined && !isNaN(day.averageSentimentNegative)) {
        acc.negative += day.averageSentimentNegative
        acc.negativeCount++
      }
      return acc
    },
    { positive: 0, neutral: 0, negative: 0, positiveCount: 0, neutralCount: 0, negativeCount: 0 }
  )

  const chartData = [
    {
      name: "Positive",
      value: avgSentiments.positiveCount > 0 ? Number((avgSentiments.positive / avgSentiments.positiveCount).toFixed(4)) : 0,
      percentage: avgSentiments.positiveCount > 0 ? (avgSentiments.positive / avgSentiments.positiveCount * 100).toFixed(1) : "0"
    },
    {
      name: "Neutral", 
      value: avgSentiments.neutralCount > 0 ? Number((avgSentiments.neutral / avgSentiments.neutralCount).toFixed(4)) : 0,
      percentage: avgSentiments.neutralCount > 0 ? (avgSentiments.neutral / avgSentiments.neutralCount * 100).toFixed(1) : "0"
    },
    {
      name: "Negative",
      value: avgSentiments.negativeCount > 0 ? Number((avgSentiments.negative / avgSentiments.negativeCount).toFixed(4)) : 0,
      percentage: avgSentiments.negativeCount > 0 ? (avgSentiments.negative / avgSentiments.negativeCount * 100).toFixed(1) : "0"
    }
  ].filter(item => item.value > 0) // Only show sentiments that have data

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{data.name} Sentiment</p>
          <p className="text-sm text-gray-600">{data.percentage}%</p>
        </div>
      )
    }
    return null
  }

  if (data.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Team Sentiment Breakdown</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No sentiment data available
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold mb-4">Team Sentiment Breakdown</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            outerRadius={80}
            fill="#8884d8"
            dataKey="value"
            label={({ name, percentage }: any) => `${name}: ${percentage}%`}
          >
            {chartData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={COLORS[entry.name.toLowerCase() as keyof typeof COLORS]} 
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  )
} 