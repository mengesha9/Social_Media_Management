import { adminAuth } from "@/lib/firebase/firebase-admin"
import { resend } from "@/lib/resend"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const actionCodeSettings = {
  url: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
  handleCodeInApp: true,
}

const emailSchema = z.object({
  email: z.string().email({ message: "Email address required" }),
})

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()
    const { error } = emailSchema.safeParse({ email })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const firebaseLink = await adminAuth.generatePasswordResetLink(
      email,
      actionCodeSettings
    )
    const oobCode = new URL(firebaseLink).searchParams.get("oobCode")
    const customResetLink = `http://accounts.localhost.com:3000/reset-password?code=${oobCode}`

    await resend.emails.send({
      from: "Agents by Squib <contact@heysquib.com>",
      to: email,
      subject: "Reset your password",
      html: `
      <h1>Reset your password</h1>
      <p>Click the link below to reset your password:</p>
      <a href="${customResetLink}">Reset Password</a>
      <p>If you didn't request this, please ignore this email.</p>
      `,
    })

    return NextResponse.json(
      { message: "Password reset email sent successfully" },
      { status: 200 }
    )
  } catch (error) {
    console.error("Error sending password reset email:", error)
    return NextResponse.json({ error: error }, { status: 500 })
  }
}
