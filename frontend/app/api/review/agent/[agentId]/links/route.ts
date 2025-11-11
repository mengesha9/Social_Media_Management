import { fetchAgentReviewLinks } from "@/lib/review/express-client"
import { NextRequest, NextResponse } from "next/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ agentId: string }> },
) {
  const { agentId } = await params

  if (!agentId) {
    return NextResponse.json(
      {
        success: false,
        error: "Agent ID is required",
      },
      { status: 400 },
    )
  }

  const searchParams = request.nextUrl.searchParams
  const limitParam = searchParams.get("limit")
  const pageParam = searchParams.get("page")
  const status = searchParams.get("status") ?? undefined
  const search = searchParams.get("search") ?? undefined

  const limit =
    limitParam !== null && !Number.isNaN(Number(limitParam)) ? Number(limitParam) : undefined
  const page =
    pageParam !== null && !Number.isNaN(Number(pageParam)) ? Number(pageParam) : undefined

  const response = await fetchAgentReviewLinks(agentId, {
    limit,
    page,
    status,
    search,
  })

  return NextResponse.json(
    response.body ?? {
      success: false,
      error: "Failed to load review links",
    },
    { status: response.status },
  )
}

