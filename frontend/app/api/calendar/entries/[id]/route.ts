import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const body = await req.text()
  const contentType = req.headers.get("content-type") ?? "application/json"
  const expressResponse = await callExpress(`/calendar/entries/${id}`, {
    method: "PUT",
    body,
    headers: {
      "Content-Type": contentType,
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

export async function DELETE(_: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const expressResponse = await callExpress(`/calendar/entries/${id}`, {
    method: "DELETE",
  })
  const responseBody = await expressResponse.text()
  return new Response(responseBody, {
    status: expressResponse.status,
    headers: {
      "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
    },
  })
}



