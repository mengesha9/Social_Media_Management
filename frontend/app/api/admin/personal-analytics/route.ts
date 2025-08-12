import { NextRequest, NextResponse } from "next/server"
import { getPersonalFirefliesAnalytics } from "@/fetches/admin/getPersonalFirefliesAnalytics"
import checkIsAdmin from "@/fetches/checkIsAdmin"
import logger from "@squib/logger"

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin()
    if (!isAdmin) {
      return NextResponse.json(
        { data: null, error: "Unauthorized - Admin access required" },
        { status: 403 }
      )
    }

    // Get query parameters
    const searchParams = request.nextUrl.searchParams
    const userId = searchParams.get('userId')
    const startDate = searchParams.get('startDate') || undefined
    const endDate = searchParams.get('endDate') || undefined

    if (!userId) {
      return NextResponse.json(
        { data: null, error: "userId is required" },
        { status: 400 }
      )
    }

    // Fetch personal analytics
    const result = await getPersonalFirefliesAnalytics(userId, startDate, endDate)

    return NextResponse.json(result)
  } catch (error) {
    logger.error('[GET /api/admin/personal-analytics] API route error', { error })
    return NextResponse.json(
      { data: null, error: "Internal server error" },
      { status: 500 }
    )
  }
} 