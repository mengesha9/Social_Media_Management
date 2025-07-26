"use client"
import React from "react"
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts"
import { InferSelectModel } from "@squib/db"
import { userConversationsDailyTable, firefliesUsersTable } from "@squib/db"

type UserConversationDaily = InferSelectModel<typeof userConversationsDailyTable>
type FirefliesUser = InferSelectModel<typeof firefliesUsersTable>

interface SpeakingTimeDistributionChartProps {
  conversationsData: UserConversationDaily[]
  usersData: FirefliesUser[]
}

export default function SpeakingTimeDistributionChart({ conversationsData, usersData }: SpeakingTimeDistributionChartProps) {
  // Calculate total speaking and silence time for all users
  const timeStats = conversationsData.reduce((acc, conversation) => {
    if (conversation.totalSpeakDuration !== null && conversation.totalSpeakDuration !== undefined && !isNaN(conversation.totalSpeakDuration) &&
        conversation.totalSilenceDuration !== null && conversation.totalSilenceDuration !== undefined && !isNaN(conversation.totalSilenceDuration)) {
      acc.totalSpeak += conversation.totalSpeakDuration
      acc.totalSilence += conversation.totalSilenceDuration
    }
    return acc
  }, { totalSpeak: 0, totalSilence: 0 })

  const totalTime = timeStats.totalSpeak + timeStats.totalSilence

  if (totalTime === 0 || isNaN(totalTime)) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Speaking Time Distribution</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No speaking time data available
        </div>
      </div>
    )
  }

  const speakPercentage = Number(((timeStats.totalSpeak / totalTime) * 100).toFixed(2))
  const silencePercentage = Number(((timeStats.totalSilence / totalTime) * 100).toFixed(2))

  const chartData = [
    {
      name: "Speaking Time",
      value: timeStats.totalSpeak,
      percentage: speakPercentage
    },
    {
      name: "Silence/Listening",
      value: timeStats.totalSilence,
      percentage: silencePercentage
    }
  ]

  const COLORS = {
    "Speaking Time": "#3b82f6", // blue-500
    "Silence/Listening": "#6b7280" // gray-500
  }

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      const hours = Math.floor(data.value / 60)
      const minutes = Math.floor(data.value % 60)
      
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{data.name}</p>
          <p className="text-sm text-blue-600">
            Time: {hours}h {minutes}m
          </p>
          <p className="text-sm text-gray-600">
            {data.percentage.toFixed(1)}% of total time
          </p>
        </div>
      )
    }
    return null
  }

  // Format time for display
  const formatTime = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = Math.floor(minutes % 60)
    return `${hours}h ${mins}m`
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold mb-4">Speaking Time Distribution</h3>
      <div className="mb-4 text-sm text-gray-600">
        Total conversation time across all users and days
      </div>
      
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={5}
            dataKey="value"
          >
            {chartData.map((entry, index) => (
              <Cell 
                key={`cell-${index}`} 
                fill={COLORS[entry.name as keyof typeof COLORS]} 
              />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
      
      {/* Summary Stats */}
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="text-center">
          <div className="flex items-center justify-center mb-1">
            <div className="w-3 h-3 bg-blue-500 rounded mr-2"></div>
            <span className="text-sm font-medium">Speaking Time</span>
          </div>
          <div className="text-lg font-bold text-blue-600">
            {formatTime(timeStats.totalSpeak)}
          </div>
          <div className="text-sm text-gray-500">
            {speakPercentage.toFixed(1)}%
          </div>
        </div>
        
        <div className="text-center">
          <div className="flex items-center justify-center mb-1">
            <div className="w-3 h-3 bg-gray-500 rounded mr-2"></div>
            <span className="text-sm font-medium">Silence/Listening</span>
          </div>
          <div className="text-lg font-bold text-gray-600">
            {formatTime(timeStats.totalSilence)}
          </div>
          <div className="text-sm text-gray-500">
            {silencePercentage.toFixed(1)}%
          </div>
        </div>
      </div>
      
      {/* Insights */}
      <div className="mt-4 text-xs text-gray-500 text-center">
        {speakPercentage > 70 ? "High speaking activity - dominated conversations" : 
         speakPercentage > 50 ? "Balanced conversation participation" : 
         "More listening than speaking - good for understanding"}
      </div>
    </div>
  )
} 