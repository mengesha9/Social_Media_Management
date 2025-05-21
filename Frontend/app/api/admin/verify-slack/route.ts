import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const webhookUrl = getPrivateEnv("SLACK_WEBHOOK_URL")
    
    if (!webhookUrl) {
      return NextResponse.json({ 
        success: false, 
        error: "SLACK_WEBHOOK_URL is not set" 
      }, { status: 400 })
    }
    
    // Test webhook with a simple message
    const testResponse = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        text: "🔍 Webhook verification test - please ignore this message"
      })
    })
    
    if (!testResponse.ok) {
      return NextResponse.json({ 
        success: false, 
        error: `Webhook test failed: ${testResponse.status} ${await testResponse.text()}`
      }, { status: 400 })
    }
    
    return NextResponse.json({ 
      success: true, 
      message: "Slack webhook is valid",
      webhookInfo: {
        url: webhookUrl.substring(0, 35) + "..." // Show partial URL for security
      }
    })
  } catch (error) {
    console.error("Error verifying Slack webhook:", error)
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : "Unknown error" 
    }, { status: 500 })
  }
} 