import { NextRequest, NextResponse } from "next/server"
import { getMeetings } from "@/fetches/admin/getFirefliesAnalytics"
import checkIsAdmin from "@/fetches/checkIsAdmin"
import logger from "@squib/logger"

export async function GET(request: NextRequest) {
  try {
    // Check if user is admin
    const isAdmin = await checkIsAdmin()
    if (!isAdmin) {
      return NextResponse.json(
        { error: "Unauthorized: Admin access required" },
        { status: 403 }
      )
    }

    // Get query parameters
    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate') || undefined
    const endDate = searchParams.get('endDate') || undefined
    const userId = searchParams.get('userId') || undefined

    // Fetch meetings data
    const result = await getMeetings(startDate, endDate, userId)

    if (result.error) {
      return NextResponse.json(
        { error: result.error },
        { status: 500 }
      )
    }

    return NextResponse.json({ data: result.data })
  } catch (error) {
    logger.error('[GET /api/admin/fireflies/meetings] API error', { error })
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
} 