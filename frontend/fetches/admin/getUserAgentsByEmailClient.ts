"use client"

import { fetchWithAuthClient } from "@/lib/fetches/fetchWithAuthClient"

export async function getUserAgentsByEmailClient(email: string) {
  try {
    const response = await fetchWithAuthClient(
      `/api/admin/user-agents-by-email?email=${encodeURIComponent(email)}`,
      {
        method: "GET",
      },
    )

    if (!response.ok) {
      throw new Error("Failed to fetch user agent data")
    }

    return await response.json()
  } catch (error) {
    console.error("Error fetching user agents by email:", error)
    return {
      data: null,
      error: "Failed to fetch user data",
      accountExists: false,
    }
  }
}
