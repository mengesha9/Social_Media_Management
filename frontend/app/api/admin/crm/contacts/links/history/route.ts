import { NextRequest, NextResponse } from "next/server"
import checkIsAdmin from "@/fetches/checkIsAdmin"

export async function GET(request: NextRequest) {
  try {
    const isAdmin = await checkIsAdmin()
    if (!isAdmin) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized - Admin access required",
        },
        { status: 403 },
      )
    }

    const searchParams = request.nextUrl.searchParams
    const limit = searchParams.get("limit") || "50"

    const goApiUrl = process.env.NEXT_PUBLIC_GO_API_URL || "http://localhost:8080"
    const fullUrl = `${goApiUrl}/crm/contacts/links/history?limit=${limit}`

    const authHeader = request.headers.get("authorization")
    
    const headers: HeadersInit = {
      "Content-Type": "application/json",
    }
    
    if (authHeader) {
      headers["Authorization"] = authHeader
    }

    const apiResponse = await fetch(fullUrl, {
      method: "GET",
      headers,
    })

    const data = await apiResponse.json()

    if (!apiResponse.ok) {
      return NextResponse.json(data, { status: apiResponse.status })
    }

    return NextResponse.json(data)
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: "Internal server error",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    )
  }
}
