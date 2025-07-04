import { getUserInfo } from "@/fetches/user/getUserInfo"
import { NextResponse } from "next/server"
import { GenerationStepData } from "@squib/db"

export async function GET() {
  try {
    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    let errorType = null
    if (data.onboarding.generationStatus === "failed" && data.onboarding.generationStepData) {
      const stepData = data.onboarding.generationStepData as GenerationStepData
      if (stepData.generation && stepData.generation.data && stepData.generation.data[0]) {
        errorType = stepData.generation.data[0].error
      }
    }

    return NextResponse.json({
      status: data.onboarding.generationStatus,
      data: data.onboarding.generationStepData,
      startedAt: data.onboarding.generationStartedAt,
      finishedAt: data.onboarding.generationCompletedAt,
      errorType: errorType,
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
