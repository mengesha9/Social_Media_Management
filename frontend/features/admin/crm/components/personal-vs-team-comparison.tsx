"use client"
import React from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts"
import { InferSelectModel } from "@squib/db"
import { userConversationsDailyTable, teamAnalyticsDailyTable } from "@squib/db"

type UserConversationDaily = InferSelectModel<typeof userConversationsDailyTable>
type TeamAnalyticsDaily = InferSelectModel<typeof teamAnalyticsDailyTable>

interface PersonalVsTeamComparisonProps {
  userConversations: UserConversationDaily[]
  teamAnalytics: TeamAnalyticsDaily[]
  userName: string
}

export default function PersonalVsTeamComparison({ 
  userConversations, 
  teamAnalytics, 
  userName 
}: PersonalVsTeamComparisonProps) {
  // Calculate user averages
  const userAvgs = userConversations.reduce(
    (acc, conv) => {
      acc.totalFillerWords += conv.userFillerWords || 0
      acc.totalQuestions += conv.userQuestions || 0
      acc.totalSpeakDuration += conv.totalSpeakDuration || 0
      acc.totalWordsPerMinute += conv.userWordsPerMinute || 0
      acc.validWpmCount += conv.userWordsPerMinute ? 1 : 0
      acc.totalTalkListenRatio += conv.talkListenRatio || 0
      acc.validTalkListenCount += conv.talkListenRatio ? 1 : 0
      acc.count += 1
      return acc
    },
    {
      totalFillerWords: 0,
      totalQuestions: 0,
      totalSpeakDuration: 0,
      totalWordsPerMinute: 0,
      validWpmCount: 0,
      totalTalkListenRatio: 0,
      validTalkListenCount: 0,
      count: 0,
    }
  )

  // Calculate team averages
  const teamAvgs = teamAnalytics.reduce(
    (acc, team) => {
      acc.totalFillerWords += team.averageFillerWords || 0
      acc.totalQuestions += team.averageQuestions || 0
      acc.totalWordsPerMinute += team.averageWordsPerMinute || 0
      acc.totalTalkListenRatio += team.averageTalkListenRatio || 0
      acc.validFillerWordsCount += team.averageFillerWords ? 1 : 0
      acc.validQuestionsCount += team.averageQuestions ? 1 : 0
      acc.validWpmCount += team.averageWordsPerMinute ? 1 : 0
      acc.validTalkListenCount += team.averageTalkListenRatio ? 1 : 0
      return acc
    },
    {
      totalFillerWords: 0,
      totalQuestions: 0,
      totalWordsPerMinute: 0,
      totalTalkListenRatio: 0,
      validFillerWordsCount: 0,
      validQuestionsCount: 0,
      validWpmCount: 0,
      validTalkListenCount: 0,
    }
  )

  const chartData = [
    {
      metric: "Questions/Day",
      [userName]: userAvgs.count > 0 ? (userAvgs.totalQuestions / userAvgs.count) : 0,
      "Team Average": teamAvgs.validQuestionsCount > 0 ? (teamAvgs.totalQuestions / teamAvgs.validQuestionsCount) : 0,
    },
    {
      metric: "Filler Words/Day",
      [userName]: userAvgs.count > 0 ? (userAvgs.totalFillerWords / userAvgs.count) : 0,
      "Team Average": teamAvgs.validFillerWordsCount > 0 ? (teamAvgs.totalFillerWords / teamAvgs.validFillerWordsCount) : 0,
    },
    {
      metric: "Words per Minute",
      [userName]: userAvgs.validWpmCount > 0 ? (userAvgs.totalWordsPerMinute / userAvgs.validWpmCount) : 0,
      "Team Average": teamAvgs.validWpmCount > 0 ? (teamAvgs.totalWordsPerMinute / teamAvgs.validWpmCount) : 0,
    },
    {
      metric: "Talk/Listen Ratio",
      [userName]: userAvgs.validTalkListenCount > 0 ? (userAvgs.totalTalkListenRatio / userAvgs.validTalkListenCount) : 0,
      "Team Average": teamAvgs.validTalkListenCount > 0 ? (teamAvgs.totalTalkListenRatio / teamAvgs.validTalkListenCount) : 0,
    },
  ]

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} style={{ color: entry.color }} className="text-sm">
              {entry.name}: {entry.value.toFixed(1)}
              {label.includes("Ratio") && "x"}
              {label.includes("Words per Minute") && " wpm"}
            </p>
          ))}
        </div>
      )
    }
    return null
  }

  if (userConversations.length === 0 || teamAnalytics.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Personal vs Team Performance</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          Insufficient data for comparison
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold mb-4">Personal vs Team Performance</h3>
      <div className="mb-4 text-sm text-gray-600">
        How {userName} compares to team averages across key metrics
      </div>
      
      <ResponsiveContainer width="100%" height={400}>
        <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
          <YAxis tick={{ fontSize: 12 }} />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          <Bar 
            dataKey={userName} 
            fill="#3b82f6" 
            name={userName}
            radius={[2, 2, 0, 0]}
          />
          <Bar 
            dataKey="Team Average" 
            fill="#6b7280" 
            name="Team Average"
            radius={[2, 2, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>

      {/* Performance indicators */}
      <div className="mt-4 grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        {chartData.map((item, index) => {
          const userValue = item[userName]
          const teamValue = item["Team Average"]
          const isHigherBetter = !item.metric.includes("Filler Words")
          const userValueNum = typeof userValue === 'string' ? parseFloat(userValue) : userValue
          const teamValueNum = typeof teamValue === 'string' ? parseFloat(teamValue) : teamValue
          const isPerformingWell = isHigherBetter ? userValueNum > teamValueNum : userValueNum < teamValueNum
          
          return (
            <div key={index} className="text-center p-2 bg-gray-50 rounded">
              <p className="text-gray-600 text-xs">{item.metric}</p>
              <div className={`font-semibold ${isPerformingWell ? 'text-green-600' : 'text-orange-600'}`}>
                {isPerformingWell ? '✓ Above Average' : '⚠ Below Average'}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
} 