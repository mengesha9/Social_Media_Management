import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { getPrivateEnv } from "@/utils/getPrivateEnv"

export async function POST(request: NextRequest) {
  console.log("Slack Connect invitation request received")
  const requestId = `next-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  console.log(`[${requestId}] Slack Connect invitation request received`)
  
  // Get environment variables
  const expressApiUrl = getPrivateEnv("EXPRESS_API_URL")
  const expressSecret = getPrivateEnv("EXPRESS_SECRET")
  
  // Log environment variables (without exposing secrets)
  console.log(`[${requestId}] EXPRESS_API_URL configured: ${!!expressApiUrl}`)
  console.log(`[${requestId}] EXPRESS_SECRET configured: ${!!expressSecret}`)
  
  try {
    // Get the authenticated user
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
    if (!expressApiUrl || !expressSecret) {
      console.error(`[${requestId}] Missing environment variables:`, {
        EXPRESS_API_URL: !!expressApiUrl,
        EXPRESS_SECRET: !!expressSecret
      })
      return NextResponse.json(
        { success: false, error: "Server configuration error - missing environment variables" },
        { status: 500 }
      )
    }
    
    console.log(`[${requestId}] Proxying to Express API: ${expressApiUrl}/slack-connect/invite`)
    const response = await fetch(`${expressApiUrl}/slack-connect/invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": expressSecret,
      },
      body: JSON.stringify(body),
    })

    const result = await response.json()
    console.log(`[${requestId}] Express API response status: ${response.status}`)
    console.log(`[${requestId}] Express API response:`, JSON.stringify(result))

    if (!response.ok) {
      console.log(`[${requestId}] Express API returned error, forwarding to client`)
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