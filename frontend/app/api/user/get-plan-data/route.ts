import { getUserInfo } from "@/fetches/user/getUserInfo"
import { NextResponse } from "next/server"
import logger from "@squib/logger"

export async function GET() {
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return NextResponse.json({ data: null, error: "User not found" }, { status: 401 })
  }

  try {
    // Return user plan information for analytics
    const planData = {
      plan: user.plan,
      billingInterval: user.billingInterval,
      hasUsedTrial: user.hasUsedTrial,
      agentLimit: user.agentLimit,
      concurrentAgentLimit: user.concurrentAgentLimit,
      stripeCustomerId: user.stripeCustomerId || null,
    }

    return NextResponse.json({ data: planData, error: null }, { status: 200 })
  } catch (error) {
    logger.error("Error fetching user plan data", { error, endpoint: "/api/user/get-plan-data", method: "GET" })
    return NextResponse.json({ data: null, error: "Failed to fetch user plan data" }, { status: 500 })
  }
}