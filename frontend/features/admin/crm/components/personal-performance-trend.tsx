"use client"
import React from "react"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts"
import { InferSelectModel } from "@squib/db"
import { userConversationsDailyTable } from "@squib/db"

type UserConversationDaily = InferSelectModel<typeof userConversationsDailyTable>

interface PersonalPerformanceTrendProps {
  data: UserConversationDaily[]
  userName: string
}

export default function PersonalPerformanceTrend({ data, userName }: PersonalPerformanceTrendProps) {
  // Prepare chart data
  const chartData = data
    .slice(0, 30) // Last 30 days
    .reverse() // Show chronologically
    .map((conv) => ({
      date: new Date(conv.date).toLocaleDateString('en-US', { 
        month: 'short', 
        day: 'numeric' 
      }),
      fullDate: conv.date,
      fillerWords: conv.userFillerWords || 0,
      questions: conv.userQuestions || 0,
      speakingMinutes: conv.totalSpeakDuration ? Math.round(conv.totalSpeakDuration / 60) : 0,
      wordsPerMinute: conv.userWordsPerMinute || 0,
      talkListenRatio: conv.talkListenRatio || 0,
    }))

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{label}</p>
          {payload.map((entry: any, index: number) => (
            <p key={index} style={{ color: entry.color }} className="text-sm">
              {entry.name}: {entry.value}
              {entry.dataKey === 'speakingMinutes' && ' min'}
              {entry.dataKey === 'wordsPerMinute' && ' wpm'}
              {entry.dataKey === 'talkListenRatio' && 'x'}
            </p>
          ))}
        </div>
      )
    }
    return null
  }

  if (data.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Performance Trends</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No conversation data available for {userName}
        </div>
      </div>
    )
  }

  return (
    <div className="bg-white p-6 rounded-lg border shadow-sm">
      <h3 className="text-lg font-semibold mb-4">Performance Trends - {userName}</h3>
      <div className="mb-4 text-sm text-gray-600">
        Last {Math.min(chartData.length, 30)} days of activity
      </div>
      
      <ResponsiveContainer width="100%" height={400}>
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
          />
          <Tooltip content={<CustomTooltip />} />
          <Legend />
          
          <Line 
            type="monotone" 
            dataKey="questions" 
            stroke="#8b5cf6" 
            strokeWidth={2}
            name="Questions Asked"
            connectNulls={false}
          />
          <Line 
            type="monotone" 
            dataKey="fillerWords" 
            stroke="#ef4444" 
            strokeWidth={2}
            name="Filler Words"
            connectNulls={false}
          />
          <Line 
            type="monotone" 
            dataKey="speakingMinutes" 
            stroke="#06b6d4" 
            strokeWidth={2}
            name="Speaking Time (min)"
            connectNulls={false}
          />
        </LineChart>
      </ResponsiveContainer>
      
      {/* Performance Summary */}
      <div className="mt-4 grid grid-cols-3 gap-4 text-sm">
        <div className="text-center">
          <p className="text-gray-500">Avg Questions/Day</p>
          <p className="text-lg font-semibold text-purple-600">
            {(chartData.reduce((sum, d) => sum + d.questions, 0) / chartData.length).toFixed(1)}
          </p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">Avg Filler Words/Day</p>
          <p className="text-lg font-semibold text-red-500">
            {(chartData.reduce((sum, d) => sum + d.fillerWords, 0) / chartData.length).toFixed(1)}
          </p>
        </div>
        <div className="text-center">
          <p className="text-gray-500">Avg Speaking Time/Day</p>
          <p className="text-lg font-semibold text-cyan-500">
            {(chartData.reduce((sum, d) => sum + d.speakingMinutes, 0) / chartData.length).toFixed(1)} min
          </p>
        </div>
      </div>
    </div>
  )
} 