import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function GET(req: NextRequest) {
  const search = req.nextUrl.search ?? ""
  const expressResponse = await callExpress(`/calendar/entries${search}`, {
    method: "GET",
  })
  const body = await expressResponse.text()
  const contentType = expressResponse.headers.get("content-type") ?? "application/json"
  return new Response(body, {
    status: expressResponse.status,
    headers: {
      "Content-Type": contentType,
    },
  })
}



