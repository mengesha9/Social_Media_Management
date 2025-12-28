import { getUserInfo } from "@/fetches/user/getUserInfo"
import { flowgladServer } from "@/lib/flowglad"
import { createAppRouterRouteHandler } from "@flowglad/nextjs/server"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

const baseRouteHandler = createAppRouterRouteHandler(flowgladServer)

async function routeHandlerWithErrorHandling(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
) {
  const { path } = await context.params
  const pathString = path?.join("/") || ""
  const { data: userData } = await getUserInfo().catch(() => ({ data: null }))

  try {
    // For POST requests to checkout-sessions/create, log the request body
    let requestBody = null
    if (request.method === "POST" && pathString === "checkout-sessions/create") {
      try {
        const requestClone = request.clone()
        requestBody = await requestClone.json()
        console.log("[Flowglad Checkout Request Body]", JSON.stringify(requestBody, null, 2))
      } catch (e) {
        console.error("[Flowglad Checkout] Failed to read request body:", e)
      }
    }

    const response = await baseRouteHandler(request, context)

    // Check if the response is an error and log it with detailed information
    if (!response.ok) {
      const responseClone = response.clone()
      let errorBody = null
      try {
        errorBody = await responseClone.json()
      } catch {
        try {
          errorBody = await responseClone.text()
        } catch {
          errorBody = "Unable to parse error response"
        }
      }

      // Log the full error details, especially the nested json object
      const errorBodyString = JSON.stringify(errorBody, null, 2)

      // Also log to console.error for full visibility
      console.error("[Flowglad API Error]", {
        endpoint: `/api/flowglad/${pathString}`,
        method: request.method,
        status: response.status,
        statusText: response.statusText,
        errorBody: errorBodyString,
        errorBodyParsed: errorBody,
        url: request.url,
      })

      logger.error("Flowglad API error response", {
        endpoint: `/api/flowglad/${pathString}`,
        method: request.method,
        status: response.status,
        statusText: response.statusText,
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        errorBodyString,
        errorBody,
        url: request.url,
        timestamp: new Date().toISOString(),
      })
    }

    return response
  } catch (error) {
    logger.error("Flowglad API exception", {
      endpoint: `/api/flowglad/${pathString}`,
      method: request.method,
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      url: request.url,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })

    return NextResponse.json(
      {
        error: "Internal server error",
        message: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    )
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return routeHandlerWithErrorHandling(request, context)
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return routeHandlerWithErrorHandling(request, context)
}
