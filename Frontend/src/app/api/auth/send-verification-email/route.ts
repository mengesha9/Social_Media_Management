import { adminAuth } from "@/lib/firebase/firebase-admin"
import { resend } from "@/lib/resend"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const emailSchema = z.object({
  email: z.string().email({ message: "Email address required" }),
})

const actionCodeSettings = {
  url: `${process.env.NEXT_PUBLIC_APP_URL}/verify-email`,
  handleCodeInApp: true,
}

export async function POST(request: NextRequest) {
  try {
    // Get email from request body
    const { email } = await request.json()

    const { error } = emailSchema.safeParse({ email })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const link = await adminAuth.generateEmailVerificationLink(
      email,
      actionCodeSettings
    )

    // Send the email
    await resend.emails.send({
      from: "Agents by Squib <agents@heysquib.com>",
      to: email,
      subject: "Verify your email address",
      html: `
                <h1>Verify your email address</h1>
                <p>Click the link below to verify your email address:</p>
                <a href="${link}">Verify Email</a>
                <p>If you didn't request this, please ignore this email.</p>
            `,
    })

    return NextResponse.json(
      { message: "Verification email sent successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error sending verification email:", error)
    return NextResponse.json(
      { error: "Failed to send verification email" },
      { status: 500 }
    )
  }
}
