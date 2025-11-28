import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.text()
  const expressResponse = await callExpress(`/calendar/entries/${id}/schedule`, {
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



