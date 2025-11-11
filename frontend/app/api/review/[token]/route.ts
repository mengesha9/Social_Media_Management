import { fetchReviewLinkByToken } from "@/lib/review/express-client"
import { NextRequest, NextResponse } from "next/server"

export async function GET(
  _request: NextRequest,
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

  const response = await fetchReviewLinkByToken(token)

  if (!response.ok) {
    return NextResponse.json(
      response.body ?? {
        success: false,
        error: "Failed to load review link",
      },
      { status: response.status },
    )
  }

  return NextResponse.json(response.body, { status: response.status })
}

