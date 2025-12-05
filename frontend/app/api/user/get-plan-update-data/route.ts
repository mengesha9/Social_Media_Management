import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const target = searchParams.get("target")

    if (!target) {
      logger.warn(`Missing target parameter`, {
        endpoint: "/api/user/get-plan-update-data",
        method: "GET",
        referer: request.headers.get("referer") || "unknown",
      })
      return NextResponse.json({ data: false, error: "Target plan is required" }, { status: 400 })
    }

    const { data: user, error } = await getUserInfo()

    if (error || !user) {
      return NextResponse.json({ data: false, error: "User not found" }, { status: 401 })
    }

    const validPlans = ["free", "trial", "standard", "pro"] as const
    if (!validPlans.includes(target as (typeof validPlans)[number])) {
      logger.warn(`Invalid plan type`, {
        endpoint: "/api/user/get-plan-update-data",
        method: "GET",
        target,
      })
      return NextResponse.json({ data: false, error: "Invalid plan type" }, { status: 400 })
    }
    // Determine agent limits based on target plan
    let agentLimit = 1 // default for free plan
    let concurrentAgentLimit = 0 // free users can't run agents

    if (target === "standard" || target === "trial") {
      agentLimit = 3
      concurrentAgentLimit = 1
    } else if (target === "pro") {
      agentLimit = 10
      concurrentAgentLimit = 1
    }

    await db
      .update(usersTable)
      .set({
        plan: target as (typeof validPlans)[number],
        agentLimit,
        concurrentAgentLimit,
      })
      .where(eq(usersTable.id, user.id))

    if (user.supabaseMetadata.pending_access === 0) {
      const supabase = await createClient()
      const { error: supabaseError } = await supabase.auth.updateUser({
        data: {
          ...user.supabaseMetadata,
          pending_access: 1,
        },
      })
      if (supabaseError) {
        return NextResponse.json(
          { data: false, error: "Failed to update user metadata" },
          { status: 500 },
        )
      }
    }

    return NextResponse.json({ data: true, error: null }, { status: 200 })
  } catch (error) {
    logger.error("Error updating user plan", {
      error,
      endpoint: "/api/user/get-plan-update-data",
      method: "GET",
    })
    return NextResponse.json({ data: false, error: "Failed to update user plan" }, { status: 500 })
  }
}
