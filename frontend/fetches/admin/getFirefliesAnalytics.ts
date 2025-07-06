import "server-only"
import { db, eq, desc, gte, lte, and } from "@squib/db"
import { 
  firefliesUsersTable, 
  userConversationsDailyTable, 
  teamAnalyticsDailyTable, 
  meetingsTable 
} from "@squib/db"

// Get all Fireflies users with admin filtering
export async function getFirefliesUsers() {
  try {
    const users = await db.select().from(firefliesUsersTable).orderBy(desc(firefliesUsersTable.createdAt))
    
    return { data: users, error: null }
  } catch (error) {
    console.error("Error fetching Fireflies users:", error)
    return { data: null, error: "Failed to fetch Fireflies users" }
  }
}

// Get user conversations data with date range filtering
export async function getUserConversationsDaily(
  startDate?: string, 
  endDate?: string, 
  userId?: string
) {
  try {
    // Build where conditions
    const conditions = []
    
    if (startDate) {
      conditions.push(gte(userConversationsDailyTable.date, startDate))
    }
    
    if (endDate) {
      conditions.push(lte(userConversationsDailyTable.date, endDate))
    }
    
    if (userId) {
      conditions.push(eq(userConversationsDailyTable.userId, userId))
    }

    const conversations = await db
      .select()
      .from(userConversationsDailyTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(
        desc(userConversationsDailyTable.date),
        userConversationsDailyTable.userId
      )
    
    return { data: conversations, error: null }
  } catch (error) {
    console.error("Error fetching user conversations:", error)
    return { data: null, error: "Failed to fetch user conversations data" }
  }
}

// Get team analytics data with date range filtering
export async function getTeamAnalyticsDaily(startDate?: string, endDate?: string) {
  try {
    // Build where conditions for date range
    const conditions = []
    
    if (startDate) {
      conditions.push(gte(teamAnalyticsDailyTable.date, startDate))
    }
    
    if (endDate) {
      conditions.push(lte(teamAnalyticsDailyTable.date, endDate))
    }

    const analytics = await db
      .select()
      .from(teamAnalyticsDailyTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(teamAnalyticsDailyTable.date))
    
    return { data: analytics, error: null }
  } catch (error) {
    console.error("Error fetching team analytics:", error)
    return { data: null, error: "Failed to fetch team analytics data" }
  }
}

// Get meetings data with date range and user filtering
export async function getMeetings(
  startDate?: string, 
  endDate?: string, 
  userId?: string
) {
  try {
    // Build where conditions
    const conditions = []
    
    if (startDate) {
      conditions.push(gte(meetingsTable.date, startDate))
    }
    
    if (endDate) {
      conditions.push(lte(meetingsTable.date, endDate))
    }
    
    if (userId) {
      conditions.push(eq(meetingsTable.userId, userId))
    }

    const meetings = await db
      .select()
      .from(meetingsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(
        desc(meetingsTable.date),
        meetingsTable.userId
      )
    
    return { data: meetings, error: null }
  } catch (error) {
    console.error("Error fetching meetings:", error)
    return { data: null, error: "Failed to fetch meetings data" }
  }
}

// Get comprehensive dashboard data for admin view
export async function getFirefliesDashboardData(
  startDate?: string, 
  endDate?: string
) {
  try {
    // Fetch all data in parallel
    const [usersResult, conversationsResult, analyticsResult, meetingsResult] = await Promise.all([
      getFirefliesUsers(),
      getUserConversationsDaily(startDate, endDate),
      getTeamAnalyticsDaily(startDate, endDate),
      getMeetings(startDate, endDate)
    ])

    // Check for any errors
    if (usersResult.error || conversationsResult.error || analyticsResult.error || meetingsResult.error) {
      const errors = [
        usersResult.error,
        conversationsResult.error,
        analyticsResult.error,
        meetingsResult.error
      ].filter(Boolean)
      
      return { 
        data: null, 
        error: `Failed to fetch dashboard data: ${errors.join(", ")}` 
      }
    }

    const dashboardData = {
      users: usersResult.data,
      userConversations: conversationsResult.data,
      teamAnalytics: analyticsResult.data,
      meetings: meetingsResult.data,
      summary: {
        totalUsers: usersResult.data?.length || 0,
        totalMeetings: meetingsResult.data?.length || 0,
        dateRange: {
          start: startDate,
          end: endDate
        }
      }
    }
    
    return { data: dashboardData, error: null }
  } catch (error) {
    console.error("Error fetching dashboard data:", error)
    return { data: null, error: "Failed to fetch comprehensive dashboard data" }
  }
}

// Get user-specific analytics (for regular users to see their own data)
export async function getUserAnalytics(
  userId: string,
  startDate?: string,
  endDate?: string
) {
  try {
    // Fetch user's own data in parallel
    const [conversationsResult, meetingsResult] = await Promise.all([
      getUserConversationsDaily(startDate, endDate, userId),
      getMeetings(startDate, endDate, userId)
    ])

    // Also get team analytics (aggregated data is okay for all users)
    const analyticsResult = await getTeamAnalyticsDaily(startDate, endDate)

    // Check for errors
    if (conversationsResult.error || meetingsResult.error || analyticsResult.error) {
      const errors = [
        conversationsResult.error,
        meetingsResult.error,
        analyticsResult.error
      ].filter(Boolean)
      
      return { 
        data: null, 
        error: `Failed to fetch user analytics: ${errors.join(", ")}` 
      }
    }

    const userAnalytics = {
      userConversations: conversationsResult.data,
      meetings: meetingsResult.data,
      teamAnalytics: analyticsResult.data, // Team aggregated data
      summary: {
        totalMeetings: meetingsResult.data?.length || 0,
        totalConversationDays: conversationsResult.data?.length || 0,
        dateRange: {
          start: startDate,
          end: endDate
        }
      }
    }
    
    return { data: userAnalytics, error: null }
  } catch (error) {
    console.error("Error fetching user analytics:", error)
    return { data: null, error: "Failed to fetch user analytics" }
  }
} 