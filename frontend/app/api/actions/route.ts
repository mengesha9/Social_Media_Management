import { getUserInfo } from "@/fetches/user/getUserInfo"
import {
  actionsTable,
  db,
  and,
  eq,
  inArray,
  gte,
  lte,
  desc,
  count,
  type SQL,
  actionTypeEnum,
  actionStatusEnum,
} from "@squib/db"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")
    const actionType = searchParams.get("actionType")
    const approvalState = searchParams.get("approvalState")
    const startDate = searchParams.get("startDate")
    const endDate = searchParams.get("endDate")
    const totalCountParam = searchParams.get("totalCount")
    const countWithFiltersParam = searchParams.get("countWithFilters")
    const approvalCountParam = searchParams.get("approvalCount")
    const approvalRateParam = searchParams.get("approvalRate")
    const pendingCountParam = searchParams.get("pendingCount")

    if (!agentId) {
      console.error("[api/actions/GET] Agent ID not provided")
      return NextResponse.json(
        { error: "Agent ID is required", data: null },
        { status: 400 }
      )
    }
    const { data: user, error: userError } = await getUserInfo()
    if (userError || !user) {
      console.error("[api/actions/GET] User not found", userError)
      return NextResponse.json(
        { error: "User not found", data: null },
        { status: 401 }
      )
    }

    // construct filters
    const whereConditions: SQL[] = [eq(actionsTable.agentId, agentId)]

    if (actionType) {
      const actionTypeList = actionType.split(",")
      // Map frontend action types to database enum values
      const mappedActionTypes = actionTypeList.map((type) => {
        switch (type) {
          case "posts":
            return "post"
          case "replies":
            return "reply"
          case "likes":
            return "like"
          case "reposts":
            return "repost"
          case "quotes":
            return "quote"
          default:
            return type
        }
      })
      whereConditions.push(
        inArray(
          actionsTable.type,
          mappedActionTypes as (typeof actionTypeEnum.enumValues)[number][]
        )
      )
    }

    if (approvalState) {
      const approvalStateList = approvalState.split(",")
      whereConditions.push(
        inArray(
          actionsTable.status,
          approvalStateList as (typeof actionStatusEnum.enumValues)[number][]
        )
      )
    }

    if (startDate) {
      const startDateObj = new Date(startDate)
      whereConditions.push(gte(actionsTable.createdAt, startDateObj))
    }

    if (endDate) {
      const endDateObj = new Date(endDate)
      whereConditions.push(lte(actionsTable.createdAt, endDateObj))
    }

    const counts = await getCounts(
      agentId,
      [
        totalCountParam ? "totalCount" : null,
        countWithFiltersParam ? "countWithFilters" : null,
        approvalCountParam ? "approvalCount" : null,
        approvalRateParam ? "approvalRate" : null,
        pendingCountParam ? "pendingCount" : null,
      ],
      whereConditions
    )

    // early return guards
    if (!actionType || !approvalState) {
      return NextResponse.json(
        {
          data: {
            actions: [],
            ...counts,
          },
          error: null,
        },
        { status: 200 }
      )
    }

    if (startDate && endDate) {
      const startDateObj = new Date(startDate)
      const endDateObj = new Date(endDate)
      if (startDateObj.getTime() > endDateObj.getTime()) {
        return NextResponse.json(
          {
            data: {
              actions: [],
              ...counts,
            },
            error: null,
          },
          { status: 200 }
        )
      }
    }

    const actions = await db
      .select()
      .from(actionsTable)
      .where(and(...whereConditions))
      .orderBy(desc(actionsTable.createdAt))
      .limit(100)

    return NextResponse.json({
      data: {
        actions,
        ...counts,
      },
      error: null,
    })
  } catch (error) {
    console.error("[api/actions/GET] Database error:", error)
    return NextResponse.json(
      { error: "Failed to fetch actions", data: null },
      { status: 500 }
    )
  }
}

const getCounts = async (
  agentId: string,
  countConditions: (string | null)[],
  whereConditions: SQL[]
) => {
  const counts = {
    totalCount: undefined as number | undefined,
    countWithFilters: undefined as number | undefined,
    approvalCount: undefined as number | undefined,
    approvalRate: undefined as number | undefined,
    pendingCount: undefined as number | undefined,
  }
  const presentConditions = countConditions.filter(
    (condition): condition is string => condition !== null
  )
  // get totalCount first, then get rates everything else in a promise.all that is conditional on the counts
  if (
    presentConditions.includes("totalCount") ||
    presentConditions.includes("approvalRate")
  ) {
    const [totalCount] = await db
      .select({ count: count() })
      .from(actionsTable)
      .where(eq(actionsTable.agentId, agentId))
    counts.totalCount = totalCount.count || 0
  }

  const promises = []
  if (presentConditions.includes("approvalRate")) {
    promises.push(
      (async () => {
        const [approvalCount] = await db
          .select({ count: count() })
          .from(actionsTable)
          .where(
            and(
              eq(actionsTable.agentId, agentId),
              eq(actionsTable.status, "approved")
            )
          )
        if (!approvalCount.count) {
          return { approvalRate: 0 }
        }
        return {
          approvalRate:
            approvalCount.count / (counts.totalCount || approvalCount.count),
        }
      })()
    )
  }
  if (presentConditions.includes("approvalCount")) {
    promises.push(
      (async () => {
        const [approvalCount] = await db
          .select({ count: count() })
          .from(actionsTable)
          .where(
            and(
              eq(actionsTable.agentId, agentId),
              eq(actionsTable.status, "approved")
            )
          )
        return { approvalCount: approvalCount.count || 0 }
      })()
    )
  }
  if (presentConditions.includes("pendingCount")) {
    promises.push(
      (async () => {
        const [pendingCount] = await db
          .select({ count: count() })
          .from(actionsTable)
          .where(
            and(
              eq(actionsTable.agentId, agentId),
              eq(actionsTable.status, "pending")
            )
          )
        return { pendingCount: pendingCount.count || 0 }
      })()
    )
  }
  if (presentConditions.includes("countWithFilters")) {
    promises.push(
      (async () => {
        const [filterCount] = await db
          .select({ count: count() })
          .from(actionsTable)
          .where(and(...whereConditions))
        return { countWithFilters: filterCount.count || 0 }
      })()
    )
  }

  const results = await Promise.all(promises)

  results.forEach((result) => {
    Object.assign(counts, result)
  })

  return counts
}
