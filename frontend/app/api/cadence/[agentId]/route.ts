import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function GET(req: NextRequest, { params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params
  const search = req.nextUrl.search ?? ""
  const expressResponse = await callExpress(`/analytics/cadence/${agentId}${search}`, {
    method: "GET",
  })
  const body = await expressResponse.text()
  return new Response(body, {
    status: expressResponse.status,
    headers: {
      "Content-Type": expressResponse.headers.get("content-type") ?? "application/json",
    },
  })
}



