import { adminAuth } from "@/lib/firebase/firebase-admin"
import { NextResponse } from "next/server"
import { z } from "zod"

const resetPasswordSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
})

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json()

    const { success } = resetPasswordSchema.safeParse({ email, password })
    if (!success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 })
    }

    const user = await adminAuth.getUserByEmail(email)
    await adminAuth.updateUser(user.uid, { password })
    return NextResponse.json({ message: "Password updated" })
  } catch (error) {
    return NextResponse.json(
      { error: "Failed to update password", details: error },
      { status: 500 }
    )
  }
}
