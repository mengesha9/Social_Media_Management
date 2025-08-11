import { NextRequest, NextResponse } from "next/server"
import logger from "@squib/logger"

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams
    const limit = searchParams.get("limit") || "10"

    const response = await fetch(
      `${process.env.EXPRESS_URL}/cal/bookings/upcoming?limit=${limit}`,
      {
        headers: {
          "X-Express-Secret": process.env.EXPRESS_SECRET!,
        },
      }
    )

    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    logger.error("GET /api/admin/crm/cal/bookings/upcoming - Error fetching upcoming bookings:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch upcoming bookings" },
      { status: 500 }
    )
  }
} 