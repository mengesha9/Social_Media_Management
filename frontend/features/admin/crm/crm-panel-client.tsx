"use client"
import React, { useEffect, useState } from "react"
import { InferSelectModel } from "@squib/db"
import { 
  firefliesUsersTable, 
  userConversationsDailyTable, 
  teamAnalyticsDailyTable, 
  meetingsTable 
} from "@squib/db"
import {
  TeamSentimentChart,
  FillerWordsTrendChart,
  QuestionsPerMeetingChart,
  MeetingsDurationTrendsChart,
  UserFillerWordsChart,
  SpeakingTimeDistributionChart,
  PersonFilter,
  PersonalPerformanceTrend,
  PersonalVsTeamComparison,
  PersonalMeetingInsights
} from "./components"
import { getPersonalFirefliesAnalyticsClient } from "@/fetches/admin/getPersonalFirefliesAnalyticsClient"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"

// Type definitions for our Fireflies data
type FirefliesUser = InferSelectModel<typeof firefliesUsersTable>
type UserConversationDaily = InferSelectModel<typeof userConversationsDailyTable>
type TeamAnalyticsDaily = InferSelectModel<typeof teamAnalyticsDailyTable>
type Meeting = InferSelectModel<typeof meetingsTable>

interface FirefliesDashboardData {
  users: FirefliesUser[] | null
  userConversations: UserConversationDaily[] | null
  teamAnalytics: TeamAnalyticsDaily[] | null
  meetings: Meeting[] | null
  summary: {
    totalUsers: number
    totalMeetings: number
    dateRange: {
      start?: string
      end?: string
    }
  }
}

interface CRMPanelClientProps {
  initialData: FirefliesDashboardData | null
  error: string | null
}

// Personal analytics data type
interface PersonalAnalyticsData {
  user: FirefliesUser
  userConversations: UserConversationDaily[]
  userMeetings: Meeting[]
  teamAnalytics: TeamAnalyticsDaily[]
  summary: {
    totalMeetings: number
    totalConversationDays: number
    avgFillerWordsPerDay: number
    avgQuestionsPerDay: number
    avgSpeakDurationPerDay: number
    avgWordsPerMinute: number
    avgTalkListenRatio: number
    dateRange: {
      start?: string
      end?: string
    }
  }
}

export default function CRMPanelClient({ initialData, error }: CRMPanelClientProps) {
  const [data, setData] = useState<FirefliesDashboardData | null>(initialData)
  const [loading, setLoading] = useState(false)
  const [selectedDateRange, setSelectedDateRange] = useState({
    start: "",
    end: ""
  })
  
  // Personal analytics state
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const [personalData, setPersonalData] = useState<PersonalAnalyticsData | null>(null)
  const [personalLoading, setPersonalLoading] = useState(false)

  // Console log the data when component mounts or data changes
  useEffect(() => {
    if (data) {
      console.log("Fireflies Dashboard Data:", data)
      console.log("Users:", data.users)
      console.log("User Conversations:", data.userConversations)
      console.log("Team Analytics:", data.teamAnalytics)
      console.log("Meetings:", data.meetings)
      console.log("Summary:", data.summary)
    }
  }, [data])

  // Handle user selection for personal analytics
  const handleUserSelect = async (userId: string | null) => {
    setSelectedUserId(userId)
    setPersonalData(null)
    
    if (!userId) {
      return
    }

    setPersonalLoading(true)
    try {
      const thirtyDaysAgo = new Date()
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)
      const startDate = thirtyDaysAgo.toISOString().split('T')[0]
      const endDate = new Date().toISOString().split('T')[0]

      const result = await getPersonalFirefliesAnalyticsClient(userId, startDate, endDate)
      
      if (result.error) {
        console.error("Error fetching personal analytics:", result.error)
        return
      }

      setPersonalData(result.data)
    } catch (error) {
      console.error("Error fetching personal analytics:", error)
    } finally {
      setPersonalLoading(false)
    }
  }

  if (error) {
    return (
      <div className="p-6 bg-red-50 border border-red-200 rounded-lg">
        <h3 className="text-red-800 font-semibold">Error Loading CRM Data</h3>
        <p className="text-red-600 mt-2">{error}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">Fireflies CRM Analytics</h2>
        {(loading || personalLoading) && (
          <div className="text-blue-600 text-sm">Loading...</div>
        )}
      </div>

      {/* Person Filter */}
      {data && data.users && data.users.length > 0 && (
        <PersonFilter
          users={data.users}
          selectedUserId={selectedUserId}
          onUserSelect={handleUserSelect}
          loading={personalLoading}
        />
      )}

      {/* Summary Cards */}
      {!selectedUserId && data && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-card p-4 rounded-lg border shadow-sm">
            <h3 className="text-sm font-medium text-foreground">Total Users</h3>
            <p className="text-2xl font-bold text-foreground">{data.summary.totalUsers}</p>
          </div>
          <div className="bg-card p-4 rounded-lg border shadow-sm">
            <h3 className="text-sm font-medium text-foreground">Total Meetings</h3>
            <p className="text-2xl font-bold text-foreground">{data.summary.totalMeetings}</p>
          </div>
          <div className="bg-card p-4 rounded-lg border shadow-sm">
            <h3 className="text-sm font-medium text-foreground">Conversation Days</h3>
            <p className="text-2xl font-bold text-foreground">{data.userConversations?.length || 0}</p>
          </div>
          <div className="bg-card p-4 rounded-lg border shadow-sm">
            <h3 className="text-sm font-medium text-foreground">Analytics Days</h3>
            <p className="text-2xl font-bold text-foreground">{data.teamAnalytics?.length || 0}</p>
          </div>
        </div>
      )}

      {/* Team-Level Analytics Charts - only show when not viewing personal analytics */}
      {!selectedUserId && data && data.teamAnalytics && data.teamAnalytics.length > 0 && (
        <div className="space-y-6">
          <h3 className="text-xl font-bold text-foreground">Team-Level Analytics</h3>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Team Sentiment Breakdown */}
            <TeamSentimentChart data={data.teamAnalytics} />
            
            
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Filler Words Trend */}
            <FillerWordsTrendChart data={data.teamAnalytics} />
            
            {/* Questions Per Meeting */}
            <QuestionsPerMeetingChart data={data.teamAnalytics} />
          </div>
          
          {/* Meetings & Duration Trends (full width) */}
          {data.meetings && data.meetings.length > 0 && (
            <MeetingsDurationTrendsChart 
              teamData={data.teamAnalytics} 
              meetingsData={data.meetings} 
            />
          )}
        </div>
      )}

      {/* Personal Analytics Section - show when a user is selected */}
      {selectedUserId && personalData && (
        <div className="space-y-6">
          <h3 className="text-xl font-bold text-foreground">
            Personal Analytics - {personalData.user.name || personalData.user.email || personalData.user.userId}
          </h3>
          
          {/* Personal Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-card p-4 rounded-lg border border-card-border">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-medium text-foreground">Personal Meetings</h3>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-4 h-4 rounded-full border-2 border-muted-foreground text-muted-foreground text-xs flex items-center justify-center cursor-pointer leading-none">
                      ?
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Total number of meetings attended in the selected time period</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <p className="text-2xl font-bold text-blue-900">{personalData.summary.totalMeetings}</p>
            </div>
            <div className="bg-card p-4 rounded-lg border border-card-border">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-medium text-foreground">Avg Questions/Day</h3>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-4 h-4 rounded-full border-2 border-muted-foreground text-muted-foreground text-xs flex items-center justify-center cursor-pointer leading-none">
                      ?
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Average number of questions asked per conversation day</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <p className="text-2xl font-bold text-purple-900">{personalData.summary.avgQuestionsPerDay.toFixed(1)}</p>
            </div>
            <div className="bg-card p-4 rounded-lg border border-card-border">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-medium text-foreground">Avg Talk/Listen Ratio</h3>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-4 h-4 rounded-full border-2 border-muted-foreground text-muted-foreground text-xs flex items-center justify-center cursor-pointer leading-none">
                      ?
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Percentage of meeting time spent speaking vs listening</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <p className="text-2xl font-bold text-cyan-900">{(personalData.summary.avgTalkListenRatio * 100).toFixed(1)}%</p>
            </div>
            <div className="bg-card p-4 rounded-lg border border-card-border">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-medium text-foreground">Activity Days</h3>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="w-4 h-4 rounded-full border-2 border-foreground text-foreground text-xs flex items-center justify-center cursor-pointer leading-none">
                      ?
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    <p>Number of days with recorded conversation activity</p>
                  </TooltipContent>
                </Tooltip>
              </div>
              <p className="text-2xl font-bold text-orange-900">{personalData.summary.totalConversationDays}</p>
            </div>
          </div>

          {/* Personal Performance Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <PersonalPerformanceTrend
              data={personalData.userConversations}
              userName={personalData.user.name || personalData.user.email || personalData.user.userId}
            />
            
            <PersonalVsTeamComparison
              userConversations={personalData.userConversations}
              teamAnalytics={personalData.teamAnalytics}
              userName={personalData.user.name || personalData.user.email || personalData.user.userId}
            />
          </div>

          {/* Personal Meeting Insights */}
          {personalData.userMeetings && personalData.userMeetings.length > 0 && (
            <PersonalMeetingInsights
              meetings={personalData.userMeetings}
              userName={personalData.user.name || personalData.user.email || personalData.user.userId}
            />
          )}
        </div>
      )}

      {/* Personal Analytics Loading State */}
      {selectedUserId && personalLoading && (
        <div className="text-center py-12">
          <div className="text-blue-600">Loading personal analytics...</div>
        </div>
      )}

      {/* Personal Analytics No Data State */}
      {selectedUserId && !personalLoading && !personalData && (
        <div className="text-center py-12">
          <p className="text-gray-500">No personal data available for selected user</p>
        </div>
      )}

      {/* Data Preview Tables (Collapsible) - only show when not viewing personal analytics */}
      {!selectedUserId && data && (data.users || data.userConversations || data.teamAnalytics || data.meetings) && (
        <details className="bg-card border rounded-lg">
          <summary className="p-4 cursor-pointer font-medium text-foreground hover:bg-card-border">
            📊 View Raw Data Tables (Click to expand)
          </summary>
          <div className="p-4 border-t bg-card space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Users Preview */}
              {data.users && data.users.length > 0 && (
                <div className="bg-card p-6 rounded-lg border shadow-sm">
                  <h3 className="text-lg font-semibold mb-4">Fireflies Users</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2">Name</th>
                          <th className="text-left py-2">Email</th>
                          <th className="text-left py-2">Admin</th>
                          <th className="text-left py-2">Transcripts</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.users.slice(0, 5).map((user) => (
                          <tr key={user.id} className="border-b">
                            <td className="py-2">{user.name || "N/A"}</td>
                            <td className="py-2">{user.email || "N/A"}</td>
                            <td className="py-2">
                              <span className={`px-2 py-1 rounded text-xs ${
                                user.isAdmin 
                                  ? "bg-success-background text-success-foreground" 
                                  : "bg-card-border text-foreground"
                              }`}>
                                {user.isAdmin ? "Admin" : "User"}
                              </span>
                            </td>
                            <td className="py-2">{user.numTranscripts}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {data.users.length > 5 && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Showing 5 of {data.users.length} users
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Recent Meetings Preview */}
              {data.meetings && data.meetings.length > 0 && (
                <div className="bg-card p-6 rounded-lg border shadow-sm">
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
                        {data.meetings.slice(0, 5).map((meeting) => (
                          <tr key={meeting.id} className="border-b">
                            <td className="py-2 truncate max-w-32">
                              {meeting.meetingTitle || "Untitled Meeting"}
                            </td>
                            <td className="py-2">{meeting.date}</td>
                            <td className="py-2">
                              {meeting.duration ? `${Math.round(meeting.duration)}min` : "N/A"}
                            </td>
                            <td className="py-2">{meeting.participantEmails.length}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {data.meetings.length > 5 && (
                      <p className="text-sm text-gray-500 mt-2">
                        Showing 5 of {data.meetings.length} meetings
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Team Analytics Preview */}
              {data.teamAnalytics && data.teamAnalytics.length > 0 && (
                <div className="bg-card p-6 rounded-lg border shadow-sm">
                  <h3 className="text-lg font-semibold mb-4">Team Analytics (Recent)</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2">Date</th>
                          <th className="text-left py-2">Avg Sentiment+</th>
                          <th className="text-left py-2">Avg Questions</th>
                          <th className="text-left py-2">Total Meetings</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.teamAnalytics.slice(0, 5).map((analytics) => (
                          <tr key={analytics.id} className="border-b">
                            <td className="py-2">{analytics.date}</td>
                            <td className="py-2">
                              {analytics.averageSentimentPositive 
                                ? `${(analytics.averageSentimentPositive * 100).toFixed(1)}%` 
                                : "N/A"}
                            </td>
                            <td className="py-2">
                              {analytics.averageQuestions?.toFixed(1) || "N/A"}
                            </td>
                            <td className="py-2">{analytics.totalMeetingsCount}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {data.teamAnalytics.length > 5 && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Showing 5 of {data.teamAnalytics.length} analytics records
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* User Conversations Preview */}
              {data.userConversations && data.userConversations.length > 0 && (
                <div className="bg-card p-6 rounded-lg border shadow-sm">
                  <h3 className="text-lg font-semibold mb-4">User Conversations (Recent)</h3>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="border-b">
                          <th className="text-left py-2">Date</th>
                          <th className="text-left py-2">User</th>
                          <th className="text-left py-2">Talk/Listen</th>
                          <th className="text-left py-2">Filler Words</th>
                        </tr>
                      </thead>
                      <tbody>
                        {data.userConversations.slice(0, 5).map((conversation) => (
                          <tr key={conversation.id} className="border-b">
                            <td className="py-2">{conversation.date}</td>
                            <td className="py-2 truncate max-w-24">{conversation.userId}</td>
                            <td className="py-2">
                              {conversation.talkListenRatio?.toFixed(2) || "N/A"}
                            </td>
                            <td className="py-2">{conversation.userFillerWords || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {data.userConversations.length > 5 && (
                      <p className="text-sm text-muted-foreground mt-2">
                        Showing 5 of {data.userConversations.length} conversation records
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </details>
      )}

      {/* No Data State */}
      {!data && !error && (
        <div className="text-center py-12">
          <p className="text-muted-foreground">No Fireflies data available</p>
          <p className="text-sm text-muted-foreground mt-2">
            Data will appear here once Fireflies analytics are synced
          </p>
        </div>
      )}
      
    </div>
  )
}
