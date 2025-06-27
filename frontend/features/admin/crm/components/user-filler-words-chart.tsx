"use client"
import React from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"
import { InferSelectModel } from "@squib/db"
import { userConversationsDailyTable, firefliesUsersTable } from "@squib/db"

type UserConversationDaily = InferSelectModel<typeof userConversationsDailyTable>
type FirefliesUser = InferSelectModel<typeof firefliesUsersTable>

interface UserFillerWordsChartProps {
  conversationsData: UserConversationDaily[]
  usersData: FirefliesUser[]
}

export default function UserFillerWordsChart({ conversationsData, usersData }: UserFillerWordsChartProps) {
  // Group conversations by user and calculate averages
  const userStats = conversationsData.reduce((acc, conversation) => {
    if (conversation.userFillerWords !== null && conversation.userFillerWords !== undefined && !isNaN(conversation.userFillerWords)) {
      if (!acc[conversation.userId]) {
        acc[conversation.userId] = { 
          total: 0, 
          count: 0, 
          diffTotal: 0, 
          diffCount: 0 
        }
      }
      acc[conversation.userId].total += conversation.userFillerWords
      acc[conversation.userId].count += 1
      
      if (conversation.userFillerWordsDiffPct !== null && conversation.userFillerWordsDiffPct !== undefined && !isNaN(conversation.userFillerWordsDiffPct)) {
        acc[conversation.userId].diffTotal += conversation.userFillerWordsDiffPct
        acc[conversation.userId].diffCount += 1
      }
    }
    return acc
  }, {} as Record<string, { total: number; count: number; diffTotal: number; diffCount: number }>)

  // Get user names for display
  const userNames = usersData.reduce((acc, user) => {
    acc[user.userId] = user.name || user.email || user.userId
    return acc
  }, {} as Record<string, string>)

  // Prepare chart data
  const chartData = Object.entries(userStats)
    .map(([userId, stats]) => ({
      userId,
      userName: userNames[userId] || userId,
      avgFillerWords: Number((stats.total / stats.count).toFixed(2)),
      avgDiffPct: stats.diffCount > 0 ? Number((stats.diffTotal / stats.diffCount).toFixed(2)) : 0,
      conversationDays: stats.count
    }))
    .filter(item => !isNaN(item.avgFillerWords) && item.avgFillerWords > 0)
    .sort((a, b) => b.avgFillerWords - a.avgFillerWords) // Sort by highest filler words
    .slice(0, 10) // Show top 10

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{data.userName}</p>
          <p className="text-sm text-red-600">
            Avg Filler Words: {data.avgFillerWords.toFixed(1)}
          </p>
          <p className="text-sm text-gray-600">
            Change: {data.avgDiffPct > 0 ? '+' : ''}{data.avgDiffPct.toFixed(1)}%
          </p>
          <p className="text-sm text-gray-500">
            Based on {data.conversationDays} conversation days
          </p>
        </div>
      )
    }
    return null
  }

  if (chartData.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Filler Words by User</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No user filler words data available
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold mb-4">Filler Words by User</h3>
      <div className="mb-4 text-sm text-gray-600">
        Top {chartData.length} users with highest average filler words per conversation
      </div>
      
      <ResponsiveContainer width="100%" height={400}>
        <BarChart 
          data={chartData} 
          layout="horizontal"
          margin={{ left: 80, right: 30, top: 20, bottom: 5 }}
        >
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis 
            type="number" 
            tick={{ fontSize: 12 }}
          />
          <YAxis 
            type="category" 
            dataKey="userName" 
            tick={{ fontSize: 11 }}
            width={75}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar 
            dataKey="avgFillerWords" 
            fill="#ef4444" 
            name="Avg Filler Words"
            radius={[0, 3, 3, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
      
      {/* Legend */}
      <div className="mt-4 flex items-center justify-center text-sm">
        <div className="flex items-center">
          <div className="w-3 h-3 bg-red-500 rounded mr-2"></div>
          <span>Average Filler Words per Conversation</span>
        </div>
      </div>
    </div>
  )
} 