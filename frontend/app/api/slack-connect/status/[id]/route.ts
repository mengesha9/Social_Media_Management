import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  try {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ success: false, error: "User not authenticated" }, { status: 401 })
    }

    const expressApiUrl = process.env.EXPRESS_API_URL || "http://localhost:8081"
    const response = await fetch(`${expressApiUrl}/slack-connect/status/${id}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
        "X-Express-Secret": process.env.EXPRESS_SECRET || "",
      },
    })

    const result = await response.json()
    if (!response.ok) {
      return NextResponse.json(result, { status: response.status })
    }
    return NextResponse.json(result)
  } catch (error) {
    console.error("Error proxying to Express API:", error)
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 })
  }
}
