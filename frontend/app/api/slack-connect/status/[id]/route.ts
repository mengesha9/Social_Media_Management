// Will use this for the admin dashboard to check the status of a Slack Connect 
// invitation when I get a chance to build it
import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function GET(
  request: NextRequest,
  context: { params: { id: string } }
) {
  try {
    // Get the authenticated user
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json(
        { success: false, error: "User not authenticated" },
        { status: 401 }
      )
    }

    const { id } = context.params

    if (!id) {
      return NextResponse.json(
        { success: false, error: "Invitation ID is required" },
        { status: 400 }
      )
    }

    // Proxy the request to the Express API
    const expressApiUrl = process.env.EXPRESS_API_URL || "http://localhost:8081"
    const response = await fetch(`${expressApiUrl}/slack-connect/status/${id}`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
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
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}