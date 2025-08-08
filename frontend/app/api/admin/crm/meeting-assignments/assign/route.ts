import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    // Get session for authentication
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()
    
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await request.json()
    
    // Determine if this is a multiple assignment request based on the presence of 'targets' array
    const isMultipleAssignment = body.targets && Array.isArray(body.targets) && body.targets.length > 0
    
    const endpoint = isMultipleAssignment ? "assign-multiple" : "assign"
    console.log(`Assigning meeting via route.ts in /crm/meeting-assignments/${endpoint}`)

    const agentApiUrl = process.env.NEXT_PUBLIC_GO_API_URL
    if (!agentApiUrl) {
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 })
    }

    const response = await fetch(`${agentApiUrl}/crm/meeting-assignments/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.access_token}`,
      },
      body: JSON.stringify(body),
    })

    // Try to parse as JSON, but handle non-JSON responses
    let data
    const contentType = response.headers.get('content-type')
    if (contentType && contentType.includes('application/json')) {
      data = await response.json()
    } else {
      // If not JSON, read as text and wrap in an error object
      const text = await response.text()
      console.error('Non-JSON response from agent-api:', text)
      data = { 
        success: false, 
        error: 'Invalid response from server', 
        details: text 
      }
    }

    if (!response.ok) {
      return NextResponse.json(data, { status: response.status })
    }

    return NextResponse.json(data)
  } catch (error) {
    console.error("Error assigning meeting:", error)
    return NextResponse.json({ success: false, error: "Failed to assign meeting" }, { status: 500 })
  }
}
