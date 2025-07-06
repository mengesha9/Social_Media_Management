"use client"
import React from "react"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts"
import { InferSelectModel } from "@squib/db"
import { meetingsTable } from "@squib/db"
import { Calendar, Clock, Users, MessageSquare } from "lucide-react"

type Meeting = InferSelectModel<typeof meetingsTable>

interface PersonalMeetingInsightsProps {
  meetings: Meeting[]
  userName: string
}

export default function PersonalMeetingInsights({ meetings, userName }: PersonalMeetingInsightsProps) {
  // Group meetings by week for frequency chart
  const weeklyMeetings = meetings.reduce((acc, meeting) => {
    const date = new Date(meeting.date)
    const weekStart = new Date(date.setDate(date.getDate() - date.getDay()))
    const weekKey = weekStart.toISOString().split('T')[0]
    
    acc[weekKey] = (acc[weekKey] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  const weeklyData = Object.entries(weeklyMeetings)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-8) // Last 8 weeks
    .map(([week, count]) => ({
      week: new Date(week).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      meetings: count
    }))

  // Meeting duration distribution
  const durationRanges = meetings.reduce((acc, meeting) => {
    if (!meeting.duration) return acc
    
    const duration = meeting.duration
    if (duration <= 30) acc['0-30 min']++
    else if (duration <= 60) acc['31-60 min']++
    else if (duration <= 90) acc['61-90 min']++
    else acc['90+ min']++
    
    return acc
  }, {
    '0-30 min': 0,
    '31-60 min': 0,
    '61-90 min': 0,
    '90+ min': 0
  })

  const durationData = Object.entries(durationRanges)
    .filter(([_, count]) => count > 0)
    .map(([range, count]) => ({
      range,
      count,
      percentage: ((count / meetings.length) * 100).toFixed(1)
    }))

  const COLORS = ['#3b82f6', '#06b6d4', '#8b5cf6', '#f59e0b']

  // Calculate summary stats
  const totalMeetings = meetings.length
  const avgDuration = meetings.filter(m => m.duration).reduce((sum, m) => sum + (m.duration || 0), 0) / meetings.filter(m => m.duration).length || 0
  const avgParticipants = meetings.reduce((sum, m) => sum + m.participantEmails.length, 0) / meetings.length || 0
  const recentMeetings = meetings.slice(0, 5)

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border rounded-lg shadow-lg">
          <p className="font-medium">{label}</p>
          <p className="text-sm" style={{ color: payload[0].color }}>
            {payload[0].name}: {payload[0].value}
          </p>
        </div>
      )
    }
    return null
  }

  if (meetings.length === 0) {
    return (
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Meeting Insights</h3>
        <div className="flex items-center justify-center h-64 text-gray-500">
          No meeting data available for {userName}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-500" />
            <h3 className="text-sm font-medium text-gray-500">Total Meetings</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">{totalMeetings}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-cyan-500" />
            <h3 className="text-sm font-medium text-gray-500">Avg Duration</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">{avgDuration.toFixed(0)}min</p>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-purple-500" />
            <h3 className="text-sm font-medium text-gray-500">Avg Participants</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">{avgParticipants.toFixed(1)}</p>
        </div>
        <div className="bg-white p-4 rounded-lg border shadow-sm">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-orange-500" />
            <h3 className="text-sm font-medium text-gray-500">Meetings/Week</h3>
          </div>
          <p className="text-2xl font-bold text-gray-900">
            {weeklyData.length > 0 ? (weeklyData.reduce((sum, w) => sum + w.meetings, 0) / weeklyData.length).toFixed(1) : '0'}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Meeting Frequency */}
        <div className="bg-white p-6 rounded-lg border shadow-sm">
          <h3 className="text-lg font-semibold mb-4">Weekly Meeting Frequency</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={weeklyData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="week" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="meetings" fill="#3b82f6" name="Meetings" radius={[2, 2, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Meeting Duration Distribution */}
        <div className="bg-white p-6 rounded-lg border shadow-sm">
          <h3 className="text-lg font-semibold mb-4">Meeting Duration Distribution</h3>
          {durationData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={durationData}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="count"
                  label={({ range, percentage }) => `${range}: ${percentage}%`}
                >
                  {durationData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">
              No duration data available
            </div>
          )}
        </div>
      </div>

      {/* Recent Meetings Table */}
      <div className="bg-white p-6 rounded-lg border shadow-sm">
        <h3 className="text-lg font-semibold mb-4">Recent Meetings</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2">Title</th>
                <th className="text-left py-2">Date</th>
                <th className="text-left py-2">Duration</th>
                <th className="text-left py-2">Participants</th>
              </tr>
            </thead>
            <tbody>
              {recentMeetings.map((meeting) => (
                <tr key={meeting.id} className="border-b hover:bg-gray-50">
                  <td className="py-2 truncate max-w-48">
                    {meeting.meetingTitle || "Untitled Meeting"}
                  </td>
                  <td className="py-2">{new Date(meeting.date).toLocaleDateString()}</td>
                  <td className="py-2">
                    {meeting.duration ? `${Math.round(meeting.duration)}min` : "N/A"}
                  </td>
                  <td className="py-2">{meeting.participantEmails.length}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {meetings.length > 5 && (
            <p className="text-sm text-gray-500 mt-2">
              Showing 5 of {meetings.length} meetings
            </p>
          )}
        </div>
      </div>
    </div>
  )
} 