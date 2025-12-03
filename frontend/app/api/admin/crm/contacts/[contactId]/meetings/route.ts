import { createClient } from "@/lib/supabase/server"
import { NextRequest, NextResponse } from "next/server"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ contactId: string }> },
) {
  try {
    const { contactId } = await params
    console.log(
      "Getting contact meetings via route.ts in /api/admin/crm/contacts/[contactId]/meetings",
    )

    // Get session for agent-api authentication
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()

    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 })
    }

    // Forward to agent-api which will proxy to express-api
    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      return NextResponse.json(
        { success: false, error: "Server configuration error" },
        { status: 500 },
      )
    }

    const response = await fetch(
      `${agentApiUrl}/crm/meeting-assignments/contacts/${contactId}/meetings`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
      },
    )

    // Try to parse as JSON, but handle non-JSON responses
    let data
    const contentType = response.headers.get("content-type")
    if (contentType && contentType.includes("application/json")) {
      data = await response.json()
    } else {
      // If not JSON, read as text and wrap in an error object
      const text = await response.text()
      console.error("Non-JSON response from agent-api:", text)
      data = {
        success: false,
        error: "Invalid response from server",
        details: text,
      }
    }

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error getting contact meetings:", error)
    return NextResponse.json(
      { success: false, error: "Failed to get contact meetings" },
      { status: 500 },
    )
  }
}
