import { getUserInfo } from "@/fetches/user/getUserInfo"
import { InferSelectModel, onboardingTable, ProgressData } from "@squib/db"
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

    let errorType = null
    if (targetOnboarding.generationStatus === "failed" && targetOnboarding.generationStepData) {
      const stepData = targetOnboarding.generationStepData as ProgressData
      // Check if any step has an error indicating insufficient data
      for (const section of stepData) {
        for (const item of section.data) {
          if (item.error && item.error.toLowerCase().includes("insufficient")) {
            errorType = "insufficient_data"
            break
          }
        }
        if (errorType) break
      }
    }

    return NextResponse.json({
      status: targetOnboarding.generationStatus,
      data: targetOnboarding.generationStepData,
      startedAt: targetOnboarding.generationStartedAt,
      finishedAt: targetOnboarding.generationCompletedAt,
      errorType: errorType,
    })
  } catch (error) {
    logger.error("Failed to fetch generation status", {
      endpoint: "/api/generation/status",
      method: "GET",
      error: error instanceof Error ? error.message : String(error),
      agentId,
    })
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
