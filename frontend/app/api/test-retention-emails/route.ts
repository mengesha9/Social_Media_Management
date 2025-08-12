import { NextRequest, NextResponse } from "next/server"
import logger from "@squib/logger"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { fetchWithAuthServer } from "@/lib/fetches/fetchWithAuthServer"
import { z } from "zod"

const testEmailSchema = z.object({
  userId: z.string().uuid(),
  emailType: z.enum(["weekly", "retention", "approval", "first-action", "all"]),
  force: z.boolean().optional().default(false), // Default to respecting user preferences
})

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const { data: user, error: authError } = await getUserInfo()
    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      )
    }

    // Check if this is a simple trigger all retention emails request
    const contentType = request.headers.get("content-type")
    let body = {}
    
    if (contentType && contentType.includes("application/json")) {
      try {
        body = await request.json()
      } catch {
        // Empty body is fine for triggering all emails
      }
    }
    
    // If no body provided, trigger all retention emails
    if (!body || Object.keys(body).length === 0) {
      // Trigger the retention email check with force=true for testing
      const response = await fetchWithAuthServer(
        `${process.env.EXPRESS_API_URL}/retention/check-and-send`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Express-Secret": process.env.EXPRESS_SECRET || "",
          },
          body: JSON.stringify({ force: true }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        return NextResponse.json(
          { error: data.error || "Failed to send retention emails" },
          { status: response.status }
        )
      }

      return NextResponse.json({
        success: true,
        totalUsers: data.totalUsers || 0,
        successCount: data.successCount || 0,
        errorCount: data.errorCount || 0,
        details: data.details,
      })
    }

    // Parse request body for specific test emails
    const validatedData = testEmailSchema.safeParse(body)

    if (!validatedData.success) {
      return NextResponse.json(
        { error: "Invalid request data", details: validatedData.error.flatten() },
        { status: 400 }
      )
    }

    const { userId, emailType, force } = validatedData.data

    // Verify the user is testing their own emails
    if (userId !== user.id) {
      return NextResponse.json(
        { error: "You can only test emails for your own account" },
        { status: 403 }
      )
    }

    // Map email types to retention router endpoints
    const emailTypeMap = {
      weekly: "weekly",
      retention: "retention",
      approval: "approval",
      "first-action": "first-action",
      all: "all",
    }

    if (emailType === "all") {
      // Send all email types
      const emailTypes = ["weekly", "retention", "approval", "first-action"] as const
      const results = []

      for (const type of emailTypes) {
        try {
          const response = await fetchWithAuthServer(
            `${process.env.EXPRESS_API_URL}/retention/test/${type}/${userId}`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Express-Secret": process.env.EXPRESS_SECRET || "",
              },
              body: JSON.stringify({ force }), // Use force parameter from request
            }
          )

          const data = await response.json()
          results.push({
            type,
            success: response.ok,
            message: data.message || data.error,
          })
        } catch (error) {
          results.push({
            type,
            success: false,
            message: `Failed to send ${type} email`,
          })
        }
      }

      const successCount = results.filter(r => r.success).length
      const failedCount = results.filter(r => !r.success).length

      return NextResponse.json({
        success: successCount > 0,
        message: `Sent ${successCount} test emails successfully${failedCount > 0 ? `, ${failedCount} failed` : ""}`,
        results,
      })
    } else {
      // Send specific email type
      const response = await fetchWithAuthServer(
        `${process.env.EXPRESS_API_URL}/retention/test/${emailTypeMap[emailType]}/${userId}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Express-Secret": process.env.EXPRESS_SECRET || "",
          },
          body: JSON.stringify({ force }), // Use force parameter from request
        }
      )

      const data = await response.json()

      if (!response.ok) {
        return NextResponse.json(
          { error: data.error || "Failed to send test email" },
          { status: response.status }
        )
      }

      return NextResponse.json({
        success: true,
        message: `Test ${emailType} email sent successfully`,
        data,
      })
    }
  } catch (error) {
    logger.error("Error sending test retention email:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}