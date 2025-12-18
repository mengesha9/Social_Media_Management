/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.calendar.getEntries.query()` instead.
 * See: frontend/fetches/calendar.ts → fetchCalendarEntries()
 */

import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest) {
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.getEntries.query()",
      migration: "See: frontend/fetches/calendar.ts → fetchCalendarEntries()",
    },
    { status: 410 },
  )
}

/*
// Old implementation:
// export async function GET(req: NextRequest) {
//   const search = req.nextUrl.search ?? ""

//   try {
//     const expressResponse = await callExpress(`/calendar/entries${search}`, {
//       method: "GET",
//     })

//     // If express-api returns an error status, try to parse and return the body
//     if (!expressResponse.ok) {
//       const body = await expressResponse.text()
//       logger.warn("Express-API returned error for calendar entries", {
//         endpoint: "/api/calendar/entries",
//         status: expressResponse.status,
//         search,
//         body: body.substring(0, 200), // Log first 200 chars
//         timestamp: new Date().toISOString(),
//       })

//       // Return the error response from express-api
//       return new Response(body, {
//         status: expressResponse.status,
//         headers: {
//           "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
//         },
//       })
//     }

//     // Success case
//     const body = await expressResponse.text()
//     const contentType = expressResponse.headers.get("content-type") ?? "application/json"
//     return new Response(body, {
//       status: expressResponse.status,
//       headers: {
//         "Content-Type": contentType,
//       },
//     })
//   } catch (error) {
//     // Network error, timeout, DNS failure, etc.
//     logger.error("Failed to fetch calendar entries from express-api", {
//       endpoint: "/api/calendar/entries",
//       search,
//       error: error instanceof Error ? error.message : String(error),
//       errorName: error instanceof Error ? error.name : "Unknown",
//       stack: error instanceof Error ? error.stack : undefined,
//       timestamp: new Date().toISOString(),
//     })

//     // Return a proper JSON error response (prevents "Unexpected end of JSON input")
//     return NextResponse.json(
//       {
//         error: "Failed to fetch calendar entries from backend service",
//         details: error instanceof Error ? error.message : "Unknown error",
//       },
//       { status: 502 }, // 502 Bad Gateway - upstream service unavailable
//     )
//   }
// }
*/
