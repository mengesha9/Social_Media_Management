import { getUserPlanUpdate } from "@/fetches/user/getUserPlanUpdate"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams
  const plan = params.get("plan") as "free" | "basic" | "growth"
  if (!plan) {
    return NextResponse.json(
      { data: null, error: "Plan not found" },
      { status: 400 }
    )
  }
  const { data, error } = await getUserPlanUpdate()

  if (!data || error) {
    return NextResponse.json(
      { data: null, error: "User not found" },
      { status: 405 }
    )
  }

  const planMap = {
    free: "free",
    hourly: "basic",
    monthly: "growth",
  }

  const userPlan = planMap[data as keyof typeof planMap]

  if (userPlan === plan) {
    return NextResponse.json({ data, error: null }, { status: 201 })
  } else {
    return NextResponse.json({ data, error }, { status: 200 })
  }
}
