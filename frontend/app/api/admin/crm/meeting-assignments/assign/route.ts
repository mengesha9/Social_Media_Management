import { NextRequest, NextResponse } from "next/server"

const API_BASE_URL = process.env.EXPRESS_API_URL || "http://localhost:8081"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Determine if this is a multiple assignment request based on the presence of 'targets' array
    const isMultipleAssignment = body.targets && Array.isArray(body.targets) && body.targets.length > 0
    
    const endpoint = isMultipleAssignment ? "assign-multiple" : "assign"
    console.log(`Assigning meeting via route.ts in /crm/meeting-assignments/${endpoint}`)

    const response = await fetch(`${API_BASE_URL}/crm/meeting-assignments/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": process.env.EXPRESS_SECRET!,
      },
      body: JSON.stringify(body),
    })

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error("Error assigning meeting:", error)
    return NextResponse.json({ success: false, error: "Failed to assign meeting" }, { status: 500 })
  }
}
