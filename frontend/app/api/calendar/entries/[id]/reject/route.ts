/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.calendar.rejectEntry.mutate()` instead.
 * See: frontend/fetches/calendar.ts → rejectCalendarEntry()
 */

import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.rejectEntry.mutate()",
      migration: "See: frontend/fetches/calendar.ts → rejectCalendarEntry()",
      id,
    },
    { status: 410 },
  )
}
//   const { id } = await params
//   const body = await req.text()
//   const expressResponse = await callExpress(`/calendar/entries/${id}/reject`, {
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
