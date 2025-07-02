"use client"
import React from "react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { InferSelectModel } from "@squib/db"
import { teamAnalyticsDailyTable } from "@squib/db"

type TeamAnalyticsDaily = InferSelectModel<typeof teamAnalyticsDailyTable>

interface FillerWordsTrendChartProps {
  data: TeamAnalyticsDaily[]
}

export default function FillerWordsTrendChart({ data }: FillerWordsTrendChartProps) {
  // Sort data by date and prepare for chart
  const chartData = data
    .filter(item => item.averageFillerWords !== null && item.averageFillerWords !== undefined && !isNaN(item.averageFillerWords))
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(item => ({
      date: new Date(item.date).toLocaleDateString(),
      fullDate: item.date,
      fillerWords: Number((item.averageFillerWords || 0).toFixed(2)),
      meetingsCount: item.totalMeetingsCount || 0
    }))

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{label}</p>
          <p className="text-sm text-blue-600">
            Avg Filler Words: {data.fillerWords?.toFixed(1) || "N/A"}
          </p>
          <p className="text-sm text-gray-600">
            Meetings: {data.meetingsCount || 0}
          </p>
        </div>
      )
    }
    return null
  }

  if (chartData.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Avg Filler Words Over Time</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No filler words data available
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold">Avg Filler Words Over Time</h3>
      <div className="mb-6 text-sm text-gray-600">
        Tracking average filler words per meeting across <strong>{chartData.length} days</strong>
      </div>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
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
            label={{ value: 'Avg Filler Words', angle: -90, position: 'Left' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line 
            type="monotone" 
            dataKey="fillerWords" 
            stroke="#3b82f6" 
            strokeWidth={2}
            dot={{ fill: "#3b82f6", strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6, stroke: "#3b82f6", strokeWidth: 2 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
} 