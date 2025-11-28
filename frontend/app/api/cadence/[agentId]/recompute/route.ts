import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function POST(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params
  const body = await req.text()
  const expressResponse = await callExpress(`/analytics/cadence/${agentId}/recompute`, {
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



