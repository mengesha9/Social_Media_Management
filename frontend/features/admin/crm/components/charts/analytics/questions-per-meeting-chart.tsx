"use client"
import React from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { InferSelectModel } from "@squib/db"
import { teamAnalyticsDailyTable } from "@squib/db"

type TeamAnalyticsDaily = InferSelectModel<typeof teamAnalyticsDailyTable>

interface QuestionsPerMeetingChartProps {
  data: TeamAnalyticsDaily[]
}

export default function QuestionsPerMeetingChart({ data }: QuestionsPerMeetingChartProps) {
  // Sort data by date and prepare for chart
  const chartData = data
    .filter(item => item.averageQuestions !== null && item.averageQuestions !== undefined && !isNaN(item.averageQuestions))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(item => ({
      date: new Date(item.date).toLocaleDateString(),
      fullDate: item.date,
      questions: Number((item.averageQuestions || 0).toFixed(2)),
      meetingsCount: item.totalMeetingsCount || 0
    }))

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{label}</p>
          <p className="text-sm text-purple-600">
            Avg Questions: {data.questions?.toFixed(1) || "N/A"}
          </p>
          <p className="text-sm text-gray-600">
            Total Meetings: {data.meetingsCount || 0}
          </p>
        </div>
      )
    }
    return null
  }

  if (chartData.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Avg Questions Asked per Meeting</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No questions data available
        </div>
      </div>
    )
  }

  // Calculate overall average
  const avgQuestions = chartData.length > 0 ? chartData.reduce((sum, item) => sum + (item.questions || 0), 0) / chartData.length : 0

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold mb-4">Avg Questions Asked per Meeting</h3>
      <div className="mb-4">
        <div className="text-sm text-gray-600 mb-2">
          Across {chartData.length} days
        </div>
        <div className="text-lg font-medium">
          Overall Average: <span className="text-purple-600">{avgQuestions.toFixed(1)} questions</span>
        </div>
      </div>
      
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="date" 
            tick={{ fontSize: 12 }}
            angle={-45}
            textAnchor="end"
            height={60}
          />
          <YAxis 
            tick={{ fontSize: 12 }}
            label={{ value: 'Avg Questions', angle: -90, position: 'insideLeft' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar 
            dataKey="questions" 
            fill="#8b5cf6" 
            name="Questions"
            radius={[2, 2, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
      
      {/* Insights */}
      <div className="mt-4 text-xs text-gray-500">
        {avgQuestions > 5 ? "High engagement - lots of questions being asked" : 
         avgQuestions > 2 ? "Moderate engagement level" : 
         "Low question activity - consider encouraging more interaction"}
      </div>
    </div>
  )
} 