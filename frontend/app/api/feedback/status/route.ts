import { getUserInfo } from "@/fetches/user/getUserInfo"
import { RefinementProgressObject } from "@squib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const agentId = searchParams.get("agentId")

    if (!agentId) {
      return NextResponse.json({ error: "Agent ID is required" }, { status: 400 })
    }

    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Find the onboarding record for this specific agent
    const onboarding = Array.isArray(data.onboarding)
      ? data.onboarding.find((o) => o.agentId === agentId)
      : data.onboarding

    if (!onboarding) {
      return NextResponse.json(
        { error: "No onboarding data found for this agent" },
        { status: 404 },
      )
    }

    return NextResponse.json({
      status: onboarding.generationStatus,
      data: onboarding.generationStepData as RefinementProgressObject,
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
