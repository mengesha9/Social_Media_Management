import { NextRequest, NextResponse } from "next/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ contactId: string }> }
) {
  try {
    const { contactId } = await params

    const response = await fetch(
      `${process.env.EXPRESS_API_URL}/cal/bookings/contact/${contactId}`,
      {
        headers: {
          "X-Express-Secret": process.env.EXPRESS_SECRET!,
        },
      }
    )

    const data = await response.json()

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error fetching contact bookings:", error)
    return NextResponse.json(
      { success: false, error: "Failed to fetch contact bookings" },
      { status: 500 }
    )
  }
} 