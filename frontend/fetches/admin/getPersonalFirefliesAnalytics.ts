import "server-only"
import { db, eq, desc, gte, lte, and } from "@squib/db"
import { 
  firefliesUsersTable, 
  userConversationsDailyTable, 
  teamAnalyticsDailyTable, 
  meetingsTable 
} from "@squib/db"

// Get personal analytics for a specific user
export async function getPersonalFirefliesAnalytics(
  userId: string,
  startDate?: string,
  endDate?: string
) {
  try {
    // Get user info
    const userResult = await db
      .select()
      .from(firefliesUsersTable)
      .where(eq(firefliesUsersTable.userId, userId))
      .limit(1)

    if (!userResult.length) {
      return { data: null, error: "User not found" }
    }

    const user = userResult[0]

    // Build date conditions
    const dateConditions = []
    if (startDate) {
      dateConditions.push(gte(userConversationsDailyTable.date, startDate))
    }
    if (endDate) {
      dateConditions.push(lte(userConversationsDailyTable.date, endDate))
    }

    // Get user's personal conversation data
    const userConversations = await db
      .select()
      .from(userConversationsDailyTable)
      .where(
        and(
          eq(userConversationsDailyTable.userId, userId),
          ...(dateConditions.length > 0 ? dateConditions : [])
        )
      )
      .orderBy(desc(userConversationsDailyTable.date))

    // Get user's meetings with same date filtering
    const meetingDateConditions = []
    if (startDate) {
      meetingDateConditions.push(gte(meetingsTable.date, startDate))
    }
    if (endDate) {
      meetingDateConditions.push(lte(meetingsTable.date, endDate))
    }

    const userMeetings = await db
      .select()
      .from(meetingsTable)
      .where(
        and(
          eq(meetingsTable.userId, userId),
          ...(meetingDateConditions.length > 0 ? meetingDateConditions : [])
        )
      )
      .orderBy(desc(meetingsTable.date))

    // Get team analytics for comparison (same date range)
    const teamDateConditions = []
    if (startDate) {
      teamDateConditions.push(gte(teamAnalyticsDailyTable.date, startDate))
    }
    if (endDate) {
      teamDateConditions.push(lte(teamAnalyticsDailyTable.date, endDate))
    }

    const teamAnalytics = await db
      .select()
      .from(teamAnalyticsDailyTable)
      .where(teamDateConditions.length > 0 ? and(...teamDateConditions) : undefined)
      .orderBy(desc(teamAnalyticsDailyTable.date))

    // Calculate personal summary metrics
    const totalMeetings = userMeetings.length
    const totalConversationDays = userConversations.length
    
    const avgMetrics = userConversations.reduce(
      (acc, conv) => {
        acc.totalFillerWords += conv.userFillerWords || 0
        acc.totalQuestions += conv.userQuestions || 0
        acc.totalSpeakDuration += conv.totalSpeakDuration || 0
        acc.totalWordsPerMinute += conv.userWordsPerMinute || 0
        acc.validWpmCount += conv.userWordsPerMinute ? 1 : 0
        acc.validTalkListenCount += conv.talkListenRatio ? 1 : 0
        acc.totalTalkListenRatio += conv.talkListenRatio || 0
        return acc
      },
      {
        totalFillerWords: 0,
        totalQuestions: 0,
        totalSpeakDuration: 0,
        totalWordsPerMinute: 0,
        validWpmCount: 0,
        validTalkListenCount: 0,
        totalTalkListenRatio: 0,
      }
    )

    const personalAnalytics = {
      user,
      userConversations,
      userMeetings,
      teamAnalytics, // For comparison
      summary: {
        totalMeetings,
        totalConversationDays,
        avgFillerWordsPerDay: totalConversationDays > 0 ? (avgMetrics.totalFillerWords / totalConversationDays) : 0,
        avgQuestionsPerDay: totalConversationDays > 0 ? (avgMetrics.totalQuestions / totalConversationDays) : 0,
        avgSpeakDurationPerDay: totalConversationDays > 0 ? (avgMetrics.totalSpeakDuration / totalConversationDays) : 0,
        avgWordsPerMinute: avgMetrics.validWpmCount > 0 ? (avgMetrics.totalWordsPerMinute / avgMetrics.validWpmCount) : 0,
        avgTalkListenRatio: avgMetrics.validTalkListenCount > 0 ? (avgMetrics.totalTalkListenRatio / avgMetrics.validTalkListenCount) : 0,
        dateRange: {
          start: startDate,
          end: endDate
        }
      }
    }

    return { data: personalAnalytics, error: null }
  } catch (error) {
    console.error("Error fetching personal analytics:", error)
    return { data: null, error: "Failed to fetch personal analytics" }
  }
} 