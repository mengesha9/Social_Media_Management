/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.calendar.generateEntry.mutate()` instead.
 * See: frontend/fetches/calendar.ts → generateCalendarEntry()
 */

import { NextRequest, NextResponse } from "next/server"

export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.generateEntry.mutate()",
      migration: "See: frontend/fetches/calendar.ts → generateCalendarEntry()",
      id,
    },
    { status: 410 },
  )
}
//   const { id } = await params
//   const expressResponse = await callExpress(`/calendar/entries/${id}/generate`, {
//     method: "POST",
//   })
//   const body = await expressResponse.text()
//   return new Response(body, {
//     status: expressResponse.status,
//     headers: {
//       "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
//     },
//   })
// }
