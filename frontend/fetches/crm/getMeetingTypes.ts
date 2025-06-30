import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

export interface MeetingType {
  type: string
  count: number
}

export interface MeetingTypesResponse {
  data: MeetingType[] | null
  error: string | null
}

export async function getMeetingTypes(): Promise<MeetingTypesResponse> {
  try {
    const response = await fetchWithAuthClient("/api/admin/crm/cal/meeting-types")
    const result = await response.json()
    
    if (result.success) {
      return {
        data: result.data,
        error: null
      }
    } else {
      return {
        data: null,
        error: result.error || "Failed to fetch meeting types"
      }
    }
  } catch (error) {
    console.error("Error fetching meeting types:", error)
    return {
      data: null,
      error: error instanceof Error ? error.message : "Unknown error"
    }
  }
} 