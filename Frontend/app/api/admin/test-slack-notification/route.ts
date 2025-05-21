import { sendRegisterMessage } from "@/utils/slack/sendRegisterMessage"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    // Create a test user object
    const testUser = {
      id: "test-user-id-" + Date.now(),
      email: "test@example.com",
      user_metadata: {
        full_name: "Test User",
        email: "test@example.com",
        timezone: "America/Los_Angeles",
        stripe_customer_id: "cus_test123456789"
      }
    }
    
    // Send test notification
    await sendRegisterMessage(testUser as any)
    
    return NextResponse.json({ 
      success: true, 
      message: "Test notification sent",
      testUser
    })
  } catch (error) {
    console.error("Error sending test notification:", error)
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error" 
    }, { status: 500 })
  }
} 