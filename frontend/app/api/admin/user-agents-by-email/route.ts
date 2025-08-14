import { NextRequest, NextResponse } from "next/server"
import { getUserAgentsByEmail } from "@/fetches/admin/getUserAgentsByEmail"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const email = searchParams.get("email")

    if (!email) {
      return NextResponse.json(
        { error: "Email parameter is required" },
        { status: 400 }
      )
    }

    const result = await getUserAgentsByEmail(email)
    return NextResponse.json(result)
  } catch (error) {
    console.error("Error in user-agents-by-email API:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}