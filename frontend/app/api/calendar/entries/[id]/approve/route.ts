import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function POST(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const expressResponse = await callExpress(`/calendar/entries/${id}/approve`, {
    method: "POST",
  })
  const body = await expressResponse.text()
  return new Response(body, {
    status: expressResponse.status,
    headers: {
      "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
    },
  })
}



