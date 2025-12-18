/**
 * @deprecated This API proxy route is deprecated.
 * Migrated to tRPC: Use `trpc.calendar.exportCsv.query()` instead.
 * See: frontend/fetches/calendar-export.ts → exportCalendarCSV()
 */

import { NextRequest, NextResponse } from "next/server"

export async function GET(req: NextRequest) {
  return NextResponse.json(
    {
      error: "This endpoint is deprecated. Please use tRPC: trpc.calendar.exportCsv.query()",
      migration: "See: frontend/fetches/calendar-export.ts → exportCalendarCSV()",
    },
    { status: 410 },
  )
}
//   const search = req.nextUrl.search ?? ""
//   const expressResponse = await callExpress(`/calendar/export/csv${search}`, {
//     method: "GET",
//   })

//   // CSV is text, so we can use text()
//   const body = await expressResponse.text()
//   const contentType = expressResponse.headers.get("content-type") ?? "text/csv"
//   const contentDisposition = expressResponse.headers.get("content-disposition")

//   const headers = new Headers({
//     "Content-Type": contentType,
//   })

//   if (contentDisposition) {
//     headers.set("Content-Disposition", contentDisposition)
//   }

//   return new Response(body, {
//     status: expressResponse.status,
//     headers,
//   })
// }
