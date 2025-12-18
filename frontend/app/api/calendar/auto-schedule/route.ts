/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.actions.autoSchedule.mutate()` instead.
 * See: frontend/fetches/calendar.ts → autoScheduleCalendar()
 */

// import { callExpress } from "@/lib/express/express-fetch"
import { NextRequest, NextResponse } from "next/server"

// export async function POST(req: NextRequest) {
//   const body = await req.text()
//   const expressResponse = await callExpress(`/actions/auto-schedule`, {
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

export async function POST(req: NextRequest) {
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.actions.autoSchedule.mutate()",
      migration: "See: frontend/fetches/calendar.ts → autoScheduleCalendar()",
    },
    { status: 410 }, // 410 Gone - resource is no longer available
  )
}
