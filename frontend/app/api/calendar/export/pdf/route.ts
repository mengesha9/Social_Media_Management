import { NextRequest } from "next/server"
import { callExpress } from "@/lib/express/express-fetch"

export async function GET(req: NextRequest) {
  const search = req.nextUrl.search ?? ""
  const expressResponse = await callExpress(`/calendar/export/pdf${search}`, {
    method: "GET",
  })
  
  const contentType = expressResponse.headers.get("content-type") ?? "application/json"
  const contentDisposition = expressResponse.headers.get("content-disposition")
  
  // Handle both PDF (binary) and JSON error responses
  let body: string | ArrayBuffer
  if (contentType?.includes("application/pdf")) {
    // PDF is binary, use arrayBuffer
    body = await expressResponse.arrayBuffer()
  } else {
    // Error response is JSON/text
    body = await expressResponse.text()
  }
  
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

