import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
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
    console.error("Error fetching booking stats:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch booking statistics" },
      { status: 500 }
    )
  }
} 