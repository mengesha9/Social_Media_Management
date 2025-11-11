import { createReviewerLink } from "@/lib/review/express-client"
import { NextRequest, NextResponse } from "next/server"

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}))

  const response = await createReviewerLink(body)

  return NextResponse.json(
    response.body ?? {
      success: false,
      error: "Failed to create reviewer link",
    },
    { status: response.status },
  )
}

