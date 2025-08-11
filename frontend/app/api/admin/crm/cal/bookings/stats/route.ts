import { NextResponse } from "next/server"
import logger from "@squib/logger"

export async function GET() {
  try {
    const response = await fetch(
      `${process.env.EXPRESS_URL}/cal/bookings/stats`,
      {
        headers: {
          "X-Express-Secret": process.env.EXPRESS_SECRET!,
        },
      }
    )

    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    logger.error("GET /api/admin/crm/cal/bookings/stats - Error fetching booking stats:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch booking statistics" },
      { status: 500 }
    )
  }
} 