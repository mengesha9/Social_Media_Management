"use client"
import React from "react"
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts"
import { InferSelectModel } from "@squib/db"
import { teamAnalyticsDailyTable, meetingsTable } from "@squib/db"

type TeamAnalyticsDaily = InferSelectModel<typeof teamAnalyticsDailyTable>
type Meeting = InferSelectModel<typeof meetingsTable>

interface MeetingsDurationTrendsChartProps {
  teamData: TeamAnalyticsDaily[]
  meetingsData: Meeting[]
}

export default function MeetingsDurationTrendsChart({ teamData, meetingsData }: MeetingsDurationTrendsChartProps) {
  // Calculate daily meeting durations from meetings data
  const dailyMeetingStats = meetingsData.reduce((acc, meeting) => {
    const date = meeting.date
    if (!acc[date]) {
      acc[date] = { totalDuration: 0, count: 0 }
    }
    const duration = meeting.duration && !isNaN(meeting.duration) ? meeting.duration : 0
    acc[date].totalDuration += duration
    acc[date].count += 1
    return acc
  }, {} as Record<string, { totalDuration: number; count: number }>)

  // Combine team data with meeting stats
  const chartData = teamData
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map(item => {
      const meetingStats = dailyMeetingStats[item.date] || { totalDuration: 0, count: 0 }
      const avgDuration = meetingStats.count > 0 ? Number((meetingStats.totalDuration / meetingStats.count).toFixed(2)) : 0
      
      return {
        date: new Date(item.date + 'T00:00:00').toLocaleDateString(),
        fullDate: item.date,
        meetingsCount: item.totalMeetingsCount || meetingStats.count,
        avgDuration: isNaN(avgDuration) ? 0 : avgDuration,
        totalDuration: Number(meetingStats.totalDuration.toFixed(2))
      }
    })
    .filter(item => item.meetingsCount > 0 || item.avgDuration > 0)

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{label}</p>
          <p className="text-sm text-blue-600">
            Meetings: {data.meetingsCount}
          </p>
          <p className="text-sm text-green-600">
            Avg Duration: {data.avgDuration.toFixed(1)} min
          </p>
          <p className="text-sm text-purple-600">
            Total Duration: {data.totalDuration.toFixed(1)} min
          </p>
        </div>
      )
    }
    return null
  }

  if (chartData.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Meetings & Duration Trends</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No meetings data available
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold">Meetings & Duration Trends</h3>
      <div className="mb-6 text-sm text-foreground">
        Tracking meeting frequency and average duration over <strong>{chartData.length} days</strong>
      </div>
      
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            dataKey="date" 
            tick={{ fontSize: 12 }}
            angle={-45}
            textAnchor="end"
            height={60}
            interval={0}
          />
          <YAxis 
            yAxisId="left"
            tick={{ fontSize: 12 }}
            label={{ value: 'Count', angle: -90, position: 'insideLeft' }}
          />
          <YAxis 
            yAxisId="right"
            orientation="right"
            tick={{ fontSize: 12 }}
            label={{ value: 'Duration (min)', angle: 90, position: 'insideRight' }}
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          <Area
            yAxisId="left"
            type="monotone"
            dataKey="meetingsCount"
            stackId="1"
            stroke="#3b82f6"
            fill="#3b82f6"
            fillOpacity={0.6}
            name="Meeting Count"
          />
          <Area
            yAxisId="right"
            type="monotone"
            dataKey="avgDuration"
            stackId="2"
            stroke="#10b981"
            fill="#10b981"
            fillOpacity={0.6}
            name="Avg Duration (min)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
} 