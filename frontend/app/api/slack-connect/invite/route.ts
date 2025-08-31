import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
  
  try {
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

    // Get the request body
    const body = await request.json()

    // Check if environment variables are configured
    if (!agentApiUrl) {
      return NextResponse.json(
        { success: false, error: "Server configuration error - missing NEXT_PUBLIC_GO_API_URL" },
        { status: 500 }
      )
    }
    
    const response = await fetch(`${agentApiUrl}/slack-connect/invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(body),
    })
    
    // Handle both JSON and non-JSON responses
    const contentType = response.headers.get("content-type");
    let result;
    
    if (contentType && contentType.includes("application/json")) {
      result = await response.json()
    } else {
      const text = await response.text()
      result = { success: false, error: text }
    }

    if (!response.ok) {
      return NextResponse.json(result, { status: response.status })
    }

    return NextResponse.json(result)
  } catch (error) {
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}