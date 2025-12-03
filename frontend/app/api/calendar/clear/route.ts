import { callExpress } from "@/lib/express/express-fetch"
import { NextRequest } from "next/server"

export async function POST(req: NextRequest) {
  const body = await req.text()
  const expressResponse = await callExpress(`/calendar/clear`, {
    method: "POST",
    body,
    headers: {
      "Content-Type": req.headers.get("content-type") ?? "application/json",
    },
  })
  const responseBody = await expressResponse.text()
  return new Response(responseBody, {
    status: expressResponse.status,
    headers: {
      "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
    },
  })
}
