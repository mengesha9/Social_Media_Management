import checkIsAdmin from "@/fetches/checkIsAdmin"
import { getFlaggedActions } from "@/lib/server/flagged-actions"
import { FlaggedActionRecord } from "@/types/flagged-action"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const isAdmin = await checkIsAdmin()

  if (!isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
  }

  const searchParams = request.nextUrl.searchParams
  const page = Number.parseInt(searchParams.get("page") ?? "", 10)
  const pageSize = Number.parseInt(searchParams.get("pageSize") ?? "", 10)
  const client = (searchParams.get("client") ?? undefined) as
    | FlaggedActionRecord["agentClient"]
    | undefined
  const typesParam = searchParams.get("type")
  const types = typesParam
    ? (typesParam
        .split(",")
        .map((value) => value.trim())
        .filter(
          (value): value is FlaggedActionRecord["type"] => value.length > 0,
        ) as FlaggedActionRecord["type"][])
    : undefined

  const {
    actions,
    totalCount,
    page: normalizedPage,
    pageSize: normalizedPageSize,
  } = await getFlaggedActions({
    page,
    pageSize,
    client,
    types,
  })

  return NextResponse.json({
    data: actions,
    meta: {
      page: normalizedPage,
      pageSize: normalizedPageSize,
      totalCount,
    },
  })
}
