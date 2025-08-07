import { InferSelectModel, userMediaTable } from "@squib/db"
import * as Sentry from "@sentry/nextjs"

export type UserMedia = InferSelectModel<typeof userMediaTable> & {
  signedUrl?: string
}

export async function getUserMedia(): Promise<{
  data: UserMedia[] | null
  error: string | null
}> {
  try {
    const response = await fetch("/api/user-media", {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    })

    if (!response.ok) {
      const errorData = await response.json()
      return {
        data: null,
        error: errorData.error || "Failed to fetch user media",
      }
    }

    const result = await response.json()
    return {
      data: result.data,
      error: null,
    }
  } catch (error) {
    console.error("Error fetching user media:", error)
    Sentry.captureException(error)
    return {
      data: null,
      error: "Failed to fetch user media",
    }
  }
}
