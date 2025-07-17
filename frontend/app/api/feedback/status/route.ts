import { getUserInfo } from "@/fetches/user/getUserInfo"
import { RefinementProgressObject } from "@squib/db"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Handle the case where onboarding is an array
    const onboarding = Array.isArray(data.onboarding)
      ? data.onboarding[0] // Get the first onboarding record
      : data.onboarding

    if (!onboarding) {
      return NextResponse.json({ error: "No onboarding data found" }, { status: 404 })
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
