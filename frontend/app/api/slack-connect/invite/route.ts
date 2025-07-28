import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  const requestId = `next-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
  console.log(`[${requestId}] Slack Connect invitation request received`)
  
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

    // Proxy the request to the Express API
    const expressApiUrl = process.env.EXPRESS_API_URL || "http://localhost:8081"
    console.log(`[${requestId}] Proxying to Express API: ${expressApiUrl}/slack-connect/invite`)
    const response = await fetch(`${expressApiUrl}/slack-connect/invite`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
        "X-Express-Secret": process.env.EXPRESS_SECRET || "",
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
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    )
  }
}