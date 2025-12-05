import { getUserInfo } from "@/fetches/user/getUserInfo"
import logger from "@squib/logger"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const { data: user, error } = await getUserInfo()

    if (error || !user) {
      return NextResponse.json({ error: "User not found" }, { status: 401 })
    }

    // Return the user plan data for PostHog identification
    return NextResponse.json({
      plan: user.plan,
      billingInterval: user.billingInterval,
      hasUsedTrial: user.hasUsedTrial,
      agentLimit: user.agentLimit,
      concurrentAgentLimit: user.concurrentAgentLimit,
      stripeCustomerId: user.stripeCustomerId,
    })
  } catch (error) {
    logger.error("[GET /api/user/plan-data] Error fetching user plan data", { error })
    return NextResponse.json({ error: "Failed to fetch user plan data" }, { status: 500 })
  }
}
