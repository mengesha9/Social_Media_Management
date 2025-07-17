import { getUserInfo } from "@/fetches/user/getUserInfo"
import { NextRequest, NextResponse } from "next/server"
import { GenerationStepData } from "@squib/db"

export async function GET(request: NextRequest) {
  try {
    const agentId = request.nextUrl.searchParams.get("agentId")
    if (!agentId) {
      return NextResponse.json({ error: "Agent ID is required" }, { status: 400 })
    }

    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    const targetOnboarding = data.onboarding.find((onboarding) => onboarding.agentId === agentId)
    if (!targetOnboarding) {
      return NextResponse.json({ error: "Onboarding not found" }, { status: 404 })
    }

    let errorType = null
    if (targetOnboarding.generationStatus === "failed" && targetOnboarding.generationStepData) {
      const stepData = targetOnboarding.generationStepData as GenerationStepData
      if (stepData.generation && stepData.generation.data && stepData.generation.data[0]) {
        errorType = stepData.generation.data[0].error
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
    console.error(error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
