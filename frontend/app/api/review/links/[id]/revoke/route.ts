import { revokeReviewerLink } from "@/lib/review/express-client"
import { NextRequest, NextResponse } from "next/server"

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params

  if (!id) {
    return NextResponse.json(
      {
        success: false,
        error: "Review link ID is required",
      },
      { status: 400 },
    )
  }

  const response = await revokeReviewerLink(id)

  return NextResponse.json(
    response.body ?? {
      success: false,
      error: "Failed to revoke review link",
    },
    { status: response.status },
  )
}

