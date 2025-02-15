import { adminAuth } from "@/lib/firebase/firebase-admin"
import { NextResponse } from "next/server"
import { NextRequest } from "next/server"
import { z } from "zod"

const tokenSchema = z.object({
  token: z.string(),
})

export async function POST(req: NextRequest) {
  try {
    const { token } = await req.json()

    const { error } = tokenSchema.safeParse({ token })

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    const isValidToken = await adminAuth.verifySessionCookie(token)

    return NextResponse.json({ valid: true, user: isValidToken })
  } catch (error) {
    return NextResponse.json({ valid: false, user: null }, { status: 401 })
  }
}
