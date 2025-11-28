import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function GET(req: NextRequest) {
  const search = req.nextUrl.search ?? ""
  const expressResponse = await callExpress(`/calendar/export/csv${search}`, {
    method: "GET",
  })
  
  // CSV is text, so we can use text()
  const body = await expressResponse.text()
  const contentType = expressResponse.headers.get("content-type") ?? "text/csv"
  const contentDisposition = expressResponse.headers.get("content-disposition")
  
  const headers = new Headers({
    "Content-Type": contentType,
  })
  
  if (contentDisposition) {
    headers.set("Content-Disposition", contentDisposition)
  }
  
  return new Response(body, {
    status: expressResponse.status,
    headers,
  })
}

