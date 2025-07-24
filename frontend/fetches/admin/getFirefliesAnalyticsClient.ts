"use client"
import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

export interface FirefliesAnalyticsData {
  users: any[] | null
  userConversations: any[] | null
  teamAnalytics: any[] | null
  meetings: any[] | null
  summary: {
    totalUsers: number
    totalMeetings: number
    dateRange: {
      start?: string
      end?: string
    }
  }
}

export async function getFirefliesAnalyticsClient(
  startDate?: string,
  endDate?: string
) {
  try {
    const params = new URLSearchParams()
    if (startDate) params.append('startDate', startDate)
    if (endDate) params.append('endDate', endDate)
    
    const queryString = params.toString()
    const url = `/api/admin/fireflies/analytics${queryString ? `?${queryString}` : ''}`
    
    const response = await fetchWithAuthClient(url, {
      method: 'GET',
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    const result = await response.json()
    return { data: result.data as FirefliesAnalyticsData, error: null }
  } catch (error) {
    console.error("Error fetching Fireflies analytics:", error)
    return { 
      data: null, 
      error: error instanceof Error ? error.message : "Failed to fetch analytics data" 
    }
  }
}
