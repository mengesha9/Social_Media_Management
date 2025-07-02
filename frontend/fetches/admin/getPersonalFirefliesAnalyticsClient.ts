"use client"

export async function getPersonalFirefliesAnalyticsClient(
  userId: string,
  startDate?: string,
  endDate?: string
) {
  try {
    const params = new URLSearchParams()
    params.set('userId', userId)
    if (startDate) params.set('startDate', startDate)
    if (endDate) params.set('endDate', endDate)

    const response = await fetch(`/api/admin/personal-analytics?${params.toString()}`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    })

    if (!response.ok) {
      throw new Error(`Failed to fetch personal analytics: ${response.statusText}`)
    }

    const result = await response.json()
    return result
  } catch (error) {
    console.error("Error fetching personal analytics (client):", error)
    return { data: null, error: error instanceof Error ? error.message : "Failed to fetch personal analytics" }
  }
} 