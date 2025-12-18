/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC:
 * - PUT: Use `trpc.calendar.updateEntry.mutate()` → frontend/fetches/calendar.ts → updateCalendarEntry()
 * - DELETE: Use `trpc.calendar.deleteEntry.mutate()` → frontend/fetches/calendar.ts → deleteCalendarEntry()
 */

import { NextRequest, NextResponse } from "next/server"

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.updateEntry.mutate()",
      migration: "See: frontend/fetches/calendar.ts → updateCalendarEntry()",
      id,
    },
    { status: 410 },
  )
}

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.deleteEntry.mutate()",
      migration: "See: frontend/fetches/calendar.ts → deleteCalendarEntry()",
      id,
    },
    { status: 410 },
  )
}

/*
// Old implementation:
// export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
//   const { id } = await params
//   const body = await req.text()
//   const contentType = req.headers.get("content-type") ?? "application/json"
//   const expressResponse = await callExpress(`/calendar/entries/${id}`, {
//     method: "PUT",
//     body,
//     headers: {
//       "Content-Type": contentType,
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

// export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
//   const { id } = await params
//   const expressResponse = await callExpress(`/calendar/entries/${id}`, {
//     method: "DELETE",
//   })
//   const responseBody = await expressResponse.text()
//   return new Response(responseBody, {
//     status: expressResponse.status,
//     headers: {
//       "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
//     },
//   })
// }
*/
