/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.calendar.approveEntry.mutate()` instead.
 * See: frontend/fetches/calendar.ts → approveCalendarEntry()
 */

import { NextRequest, NextResponse } from "next/server"

export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.approveEntry.mutate()",
      migration: "See: frontend/fetches/calendar.ts → approveCalendarEntry()",
      id,
    },
    { status: 410 },
  )
}
//   const { id } = await params
//   const expressResponse = await callExpress(`/calendar/entries/${id}/approve`, {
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
