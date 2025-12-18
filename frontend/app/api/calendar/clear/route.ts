/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.calendar.clear.mutate()` instead.
 * See: frontend/fetches/calendar.ts → clearCalendarEntries()
 */

import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.clear.mutate()",
      migration: "See: frontend/fetches/calendar.ts → clearCalendarEntries()",
    },
    { status: 410 },
  )
}
//   const body = await req.text()
//   const expressResponse = await callExpress(`/calendar/clear`, {
//     method: "POST",
//     body,
//     headers: {
//       "Content-Type": req.headers.get("content-type") ?? "application/json",
//     },
//   })
//   const responseBody = await expressResponse.text()
//   return new Response(responseBody, {
//     status: expressResponse.status,
//     headers: {
//       "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
//     },
//   })
// }
