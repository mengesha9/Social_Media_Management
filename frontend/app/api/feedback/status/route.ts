import { getUserInfo } from "@/fetches/user/getUserInfo"
import { RefinementProgressObject } from "@squib/db"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const { data, error } = await getUserInfo({ withOnboarding: true })
    if (error || !data) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json({
      status: data.onboarding.generationStatus,
      data: data.onboarding.generationStepData as RefinementProgressObject,
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}
