import { submitReviewFeedback } from "@/lib/review/express-client"
import { NextRequest, NextResponse } from "next/server"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params

  if (!token) {
    return NextResponse.json(
      {
        success: false,
        error: "Review token is required",
      },
      { status: 400 },
    )
  }

  const payload = await request.json().catch(() => ({}))

  const response = await submitReviewFeedback(token, payload)

  return NextResponse.json(
    response.body ?? {
      success: false,
      error: "Failed to submit feedback",
    },
    { status: response.status },
  )
}

