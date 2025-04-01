import { NextResponse } from "next/server"
import type { NextRequest } from "next/server"

export function middleware(request: NextRequest) {
  // Get the origin making the request
  const origin = request.headers.get("origin") || ""

  // Allow list of origins
  const allowedOrigins = [
    "http://localhost:3000",
    "http://localhost:3001",
    "https://dev.heysquib.com",
    "https://api.heysquib.com",
    "https://squib-git-dev-setup-squib.vercel.app",
  ]

  // Check if the origin is allowed
  const isAllowedOrigin =
    allowedOrigins.includes(origin) || origin.endsWith(".heysquib.com")

  // Handle CORS preflight requests
  if (request.method === "OPTIONS") {
    return new NextResponse(null, {
      status: 200,
      headers: {
        "Access-Control-Allow-Origin": isAllowedOrigin
          ? origin
          : allowedOrigins[0],
        "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
        "Access-Control-Allow-Headers":
          "Content-Type, Authorization, X-User-ID",
        "Access-Control-Allow-Credentials": "true",
        "Access-Control-Max-Age": "86400",
      },
    })
  }

  // Handle actual requests
  const response = NextResponse.next()

  // Add CORS headers to all responses
  response.headers.set(
    "Access-Control-Allow-Origin",
    isAllowedOrigin ? origin : allowedOrigins[0]
  )
  response.headers.set(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, OPTIONS"
  )
  response.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-User-ID"
  )
  response.headers.set("Access-Control-Allow-Credentials", "true")

  return response
}

// Configure which paths should be processed by this middleware
export const config = {
  matcher: ["/api/:path*", "/((?!_next|static|images|favicon.ico).*)"],
}
