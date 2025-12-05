import { getUserInfo } from "@/fetches/user/getUserInfo"
import { InferSelectModel, onboardingTable } from "@squib/db"
import logger from "@squib/logger"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const agentId = request.nextUrl.searchParams.get("agentId")

  try {
    if (!agentId) {
      return NextResponse.json({ error: "Agent ID is required" }, { status: 400 })
    }

    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const targetOnboarding = data.onboarding.find(
      (onboarding: InferSelectModel<typeof onboardingTable>) => onboarding.agentId === agentId,
    )
    if (!targetOnboarding) {
      return NextResponse.json({ error: "Onboarding not found" }, { status: 404 })
    }

    // During refinement, we return the current progress data
    if (targetOnboarding.generationStatus === "refining") {
      return NextResponse.json({
        status: targetOnboarding.generationStatus,
        data: targetOnboarding.generationStepData,
        refinementCount: targetOnboarding.refinementCount,
      })
    }

    // If not refining, return empty progress
    return NextResponse.json({
      status: targetOnboarding.generationStatus,
      data: [],
      refinementCount: targetOnboarding.refinementCount,
    })
  } catch (error) {
    logger.error("Failed to fetch refinement status", {
      endpoint: "/api/refinement/status",
      method: "GET",
      error: error instanceof Error ? error.message : String(error),
      agentId,
    })
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
