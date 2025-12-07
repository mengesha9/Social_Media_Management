import { callExpress } from "@/lib/express/express-fetch"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params
  const search = req.nextUrl.search ?? ""

  try {
    const expressResponse = await callExpress(`/analytics/cadence/${agentId}${search}`, {
      method: "GET",
    })

    // If express-api returns an error status, try to parse and return the body
    if (!expressResponse.ok) {
      const body = await expressResponse.text()
      logger.warn("Express-API returned error for cadence/client feedback", {
        endpoint: "/api/cadence/[agentId]",
        agentId,
        status: expressResponse.status,
        search,
        body: body.substring(0, 200), // Log first 200 chars
        timestamp: new Date().toISOString(),
      })

      // Return the error response from express-api
      return new Response(body, {
        status: expressResponse.status,
        headers: {
          "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
        },
      })
    }

    // Success case
    const body = await expressResponse.text()
    return new Response(body, {
      status: expressResponse.status,
      headers: {
        "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
      },
    })
  } catch (error) {
    // Network error, timeout, DNS failure, etc.
    logger.error("Failed to fetch cadence/client feedback from express-api", {
      endpoint: "/api/cadence/[agentId]",
      agentId,
      search,
      error: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : "Unknown",
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    // Return a proper JSON error response (prevents "Unexpected end of JSON input")
    return NextResponse.json(
      {
        error: "Failed to fetch cadence data from backend service",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 502 }, // 502 Bad Gateway - upstream service unavailable
    )
  }
}
