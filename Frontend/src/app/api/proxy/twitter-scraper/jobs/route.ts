import { NextRequest, NextResponse } from "next/server"
import { getApiBaseUrl, getCommonHeaders } from "../../../../../lib/api/utils"
import {
  TwitterScraperJobRequest,
  TwitterScraperJobResponse,
} from "../../../../../lib/api/types"
import { fetchWithAuthServer } from "@/lib/utils/supabase/fetchWithAuthServer"

/**
 * Proxy endpoint for creating Twitter scraper jobs
 *
 * This endpoint intercepts requests to create Twitter scraper jobs and handles
 * any potential errors or response format issues.
 */
export async function POST(request: NextRequest) {
  try {
    // Get the request body
    const body = (await request.json()) as TwitterScraperJobRequest

    // Get the base URL from the same function used in the API service
    const baseUrl = getApiBaseUrl()

    // Make the request to the actual Twitter scraper API
    const response = await fetchWithAuthServer(
      `${baseUrl}/twitter-scraper/jobs`,
      {
        method: "POST",
        headers: getCommonHeaders(),
        body: JSON.stringify(body),
      }
    )

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error creating scraper job: ${errorText}`)

      // Try to parse the error as JSON
      try {
        const errorJson = JSON.parse(errorText)
        return NextResponse.json(
          {
            error: `Failed to create scraper job: ${errorJson.error || errorText}`,
          },
          { status: response.status }
        )
      } catch (e) {
        // If it's not JSON, return the raw error text
        return NextResponse.json(
          { error: `Failed to create scraper job: ${errorText}` },
          { status: response.status }
        )
      }
    }

    // Return the response
    const data = (await response.json()) as TwitterScraperJobResponse

    // Ensure the response has the expected format
    if (!data.jobId) {
      console.warn("Unexpected response format from scraper API:", data)
      // Add a jobId if it's missing
      data.jobId = `job-${Date.now()}`
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error in Twitter scraper jobs proxy:", error)
    const errorMessage = error instanceof Error ? error.message : String(error)

    return NextResponse.json(
      {
        error: `Proxy error: ${errorMessage}`,
      },
      { status: 500 }
    )
  }
}
