import { NextRequest, NextResponse } from "next/server"
import { getApiBaseUrl, getCommonHeaders, logApiCall } from "@/lib/api/utils"
import { fetchWithAuthServer } from "@/lib/utils/supabase/fetchWithAuthServer"

/**
 * GET handler for Twitter scraper job status
 *
 * This endpoint proxies requests to the Twitter scraper service to get the status of a job.
 * It handles errors related to floating-point progress values and provides a consistent response format.
 *
 * @param request - The incoming request
 * @param params - The route parameters, including jobId
 * @returns NextResponse with job status or error information
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ jobId: string }> }
) {
  const resolvedParams = await Promise.resolve(params)
  const { jobId } = resolvedParams

  if (!jobId) {
    const errorMessage = "Missing jobId parameter"
    console.error(errorMessage)
    logApiCall("GET", `/api/proxy/twitter-scraper/[jobId]`, {}, "error")
    return NextResponse.json({ error: errorMessage }, { status: 400 })
  }

  try {
    // Get the base URL from the same function used in the API service
    const baseUrl = getApiBaseUrl()
    const apiEndpoint = `${baseUrl}/twitter-scraper/jobs/${jobId}`

    logApiCall("GET", apiEndpoint, { jobId })

    // Make the request directly to the actual Twitter scraper API
    const response = await fetchWithAuthServer(apiEndpoint, {
      method: "GET",
      headers: getCommonHeaders(),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error(`Error from Twitter scraper API: ${errorText}`)

      // Check if the error is about the floating-point progress
      if (
        errorText.includes("cannot unmarshal number") &&
        errorText.includes(
          "into Go struct field JobStatus.data.progress of type int"
        )
      ) {
        console.log(
          "Detected floating-point progress error, returning fixed response"
        )

        // Extract the floating-point number from the error message if possible
        const progressMatch = errorText.match(/number\s+([\d.]+)\s+into/)
        const progressValue = progressMatch ? parseFloat(progressMatch[1]) : 80

        // Return a fixed response with an integer progress value
        return NextResponse.json({
          data: {
            status: "in_progress",
            progress: Math.round(progressValue), // Round the extracted value or default to 80
            message: "Processing Twitter data",
          },
        })
      }

      // For other errors, pass them through
      logApiCall("GET", apiEndpoint, { jobId, error: errorText }, "error")
      return NextResponse.json(
        { error: errorText, status: "error" },
        { status: response.status }
      )
    }

    // Parse the response
    const data = await response.json()

    // Fix the progress value if it's a floating-point number
    if (data.data && typeof data.data.progress === "number") {
      data.data.progress = Math.round(data.data.progress)
    }

    return NextResponse.json(data)
  } catch (error: any) {
    // Handle other errors
    const errorMessage = error.message || "Failed to poll job status"
    console.error("Error polling job:", errorMessage)
    logApiCall("GET", `/api/proxy/twitter-scraper/${jobId}`, { jobId }, "error")

    return NextResponse.json(
      { error: errorMessage, status: "error" },
      { status: 500 }
    )
  }
}
