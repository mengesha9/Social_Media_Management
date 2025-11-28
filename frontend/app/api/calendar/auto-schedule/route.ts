import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function POST(req: NextRequest) {
  const body = await req.text()
  const expressResponse = await callExpress(`/actions/auto-schedule`, {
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



