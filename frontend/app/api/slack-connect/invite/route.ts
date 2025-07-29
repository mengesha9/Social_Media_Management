import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  const requestId = `next-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  console.log(`[${requestId}] Slack Connect invitation request received`)
  
  const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
  
  try {
    const supabase = await createClient()
    const {
      data: { session },
    } = await supabase.auth.getSession()
    
    console.log(`[${requestId}] Session check completed, authenticated: ${!!session}`)

    if (!session) {
      return NextResponse.json(
        { success: false, error: "User not authenticated" },
        { status: 401 }
      )
    }

    // Get the request body
    const body = await request.json()
    console.log(`[${requestId}] Request body parsed:`, JSON.stringify(body))

    // Check if environment variables are configured
    if (!agentApiUrl) {
      console.error(`[${requestId}] Missing environment variables:`, {
        NEXT_PUBLIC_GO_API_URL: !!agentApiUrl
      })
      return NextResponse.json(
        { success: false, error: "Server configuration error - missing NEXT_PUBLIC_GO_API_URL" },
        { status: 500 }
      )
    }
    
    console.log(`[${requestId}] Proxying to Agent API: ${agentApiUrl}/slack-connect/invite`)
    const response = await fetch(`${agentApiUrl}/slack-connect/invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(body),
    })

    console.log(`[${requestId}] Agent API response status: ${response.status}`)
    
    // Handle both JSON and non-JSON responses
    const contentType = response.headers.get("content-type");
    let result;
    
    if (contentType && contentType.includes("application/json")) {
      result = await response.json()
      console.log(`[${requestId}] Agent API response:`, JSON.stringify(result))
    } else {
      const text = await response.text()
      console.log(`[${requestId}] Agent API response (text):`, text)
      result = { success: false, error: text }
    }

    if (!response.ok) {
      console.log(`[${requestId}] Agent API returned error, forwarding to client`)
      return NextResponse.json(result, { status: response.status })
    }

    console.log(`[${requestId}] Successfully processed Slack invitation request`)
    return NextResponse.json(result)
  } catch (error) {
    console.error(`[${requestId}] Error in Next.js API route:`, error)
    console.error(`[${requestId}] Error details:`, {
      message: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : undefined,
    })
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}