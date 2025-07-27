import { NextRequest, NextResponse } from "next/server"

const API_BASE_URL = process.env.EXPRESS_API_URL || "http://localhost:8081"

export async function GET(request: NextRequest, { params }: { params: Promise<{ contactId: string }> }) {
  try {
    const { contactId } = await params
    console.log("Getting contact meetings via route.ts in /api/admin/crm/contacts/[contactId]/meetings")

    const response = await fetch(`${API_BASE_URL}/crm/meeting-assignments/contacts/${contactId}/meetings`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        "X-Express-Secret": process.env.EXPRESS_SECRET!,
      },
    })

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error("Error getting contact meetings:", error)
    return NextResponse.json({ success: false, error: "Failed to get contact meetings" }, { status: 500 })
  }
}