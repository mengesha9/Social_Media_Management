import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const parseUrlSchema = z.object({
  url: z.string().url(),
})

export const maxDuration = 60 // 1 minute timeout

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const validatedData = parseUrlSchema.safeParse(body)

    if (!validatedData.success) {
      console.error("[parse-url] Validation failed:", validatedData.error)
      return NextResponse.json({ error: "Invalid URL provided" }, { status: 400 })
    }

    const { url } = validatedData.data
    console.log("[parse-url] Attempting to parse URL:", url)

    // Use Jina Reader to extract content from the URL
    // Jina Reader is a free service that extracts clean content from web pages
    const jinaUrl = `https://r.jina.ai/${url}`

    let response: Response
    try {
      response = await fetch(jinaUrl, {
        headers: {
          Accept: "application/json",
          "X-Return-Format": "markdown",
        },
        signal: AbortSignal.timeout(45000), // 45 second timeout
      })
    } catch (fetchError: any) {
      // Handle network/timeout errors
      console.error("[parse-url] Fetch error:", {
        name: fetchError.name,
        code: fetchError.code,
        message: fetchError.message,
      })

      if (fetchError.name === "AbortError" || fetchError.code === "UND_ERR_CONNECT_TIMEOUT") {
        return NextResponse.json(
          {
            error:
              "Request timed out while trying to fetch the URL. The website may be slow or unreachable.",
          },
          { status: 408 },
        )
      }
      if (fetchError.code === "ENOTFOUND" || fetchError.code === "ECONNREFUSED") {
        return NextResponse.json(
          { error: "Could not connect to the URL. Please check that it's valid and accessible." },
          { status: 400 },
        )
      }
      // Generic network error
      return NextResponse.json(
        { error: "Network error while trying to fetch the URL. Please try again." },
        { status: 503 },
      )
    }

    if (!response.ok) {
      // Log the error for debugging
      const errorText = await response.text().catch(() => "Could not read error response")
      console.error("[parse-url] Jina Reader returned error:", {
        status: response.status,
        statusText: response.statusText,
        body: errorText.substring(0, 500),
      })

      // Handle specific error cases
      if (response.status === 451) {
        return NextResponse.json(
          {
            error:
              "This URL is unavailable or blocked by the content provider. Please try a different URL.",
          },
          { status: 400 },
        )
      } else if (response.status === 404) {
        return NextResponse.json(
          { error: "URL not found. Please check the URL and try again." },
          { status: 400 },
        )
      } else if (response.status === 403) {
        return NextResponse.json(
          { error: "Access to this URL is forbidden. Please try a different URL." },
          { status: 400 },
        )
      } else if (response.status === 401) {
        return NextResponse.json(
          {
            error:
              "Unable to access this URL. The content may be behind a paywall or require authentication.",
          },
          { status: 400 },
        )
      }

      return NextResponse.json(
        { error: `Failed to parse URL: ${response.statusText}. ${errorText.substring(0, 200)}` },
        { status: response.status },
      )
    }

    const data = await response.json()

    console.log("[parse-url] Jina response structure:", {
      hasData: !!data.data,
      hasTitle: !!(data.data?.title || data.title),
      hasContent: !!(data.data?.content || data.content),
      keys: Object.keys(data),
    })

    // Extract title and content from Jina response
    const title = data.data?.title || data.title || "Untitled"
    const content = data.data?.content || data.content || ""

    if (!content) {
      console.error("[parse-url] No content extracted from URL")
      return NextResponse.json(
        { error: "Could not extract content from URL. The page may be empty or protected." },
        { status: 400 },
      )
    }

    // Limit content to reasonable size (e.g., 10000 characters)
    const truncatedContent = content.length > 10000 ? content.substring(0, 10000) + "..." : content

    console.log("[parse-url] Successfully parsed URL:", {
      title,
      contentLength: truncatedContent.length,
    })

    return NextResponse.json({
      title,
      content: truncatedContent,
      url,
    })
  } catch (error: any) {
    console.error("[parse-url] Error:", error)

    // Check for timeout errors that weren't caught earlier
    if (
      error.name === "AbortError" ||
      error.code === "ETIMEDOUT" ||
      error.code === "UND_ERR_CONNECT_TIMEOUT"
    ) {
      return NextResponse.json(
        { error: "Request timed out. The website may be slow or temporarily unavailable." },
        { status: 408 },
      )
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to parse URL. Please check the URL and try again.",
      },
      { status: 500 },
    )
  }
}
