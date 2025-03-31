import { createClient } from "@/lib/utils/supabase/client"
import { resend } from "@/lib/resend"
import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"

const supabase = createClient()

const emailSchema = z.object({
  email: z.string().email({ message: "Email address required" }),
})

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()
    const { success } = emailSchema.safeParse({ email })

    if (!success) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      )
    }

    if (!email) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    const resetLink = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
    })

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
    })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    await resend.emails.send({
      from: "Agents by Squib <contact@heysquib.com>",
      to: email,
      subject: "Reset your password",
      html: `
      <h1>Reset your password</h1>
      <p>Click the link below to reset your password:</p>
      <a href="${resetLink}">Reset Password</a>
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
