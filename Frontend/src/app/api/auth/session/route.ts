import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import { NextRequest } from "next/server"

const SESSION_EXPIRATION_TIME = 5 * 24 * 60 * 60 * 1000
export async function POST(req: NextRequest) {
  const { token } = await req.json()

  const sessionCookie = await adminAuth.createSessionCookie(token, {
    expiresIn: SESSION_EXPIRATION_TIME,
  })
  const store = await cookies()

  store.set("session", sessionCookie, {
    maxAge: SESSION_EXPIRATION_TIME,
    path: "/",
    domain:
      process.env.NODE_ENV === "production"
        ? ".heysquib.com"
        : ".localhost.com",
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
  })
  return NextResponse.json({ message: "Token received" })
}

export async function GET() {
  try {
    const store = await cookies()
    const sessionCookie = store.get("session")?.value
    if (!sessionCookie) {
      return Response.json({ user: null })
    }

    // Verify the session cookie and get the user
    const decodedClaim = await adminAuth.verifySessionCookie(sessionCookie)
    const user = await adminAuth.getUser(decodedClaim.uid)
    const userData = await adminDb.collection("users").doc(user.uid).get()

    return Response.json({
      user: {
        ...userData.data(),
        ...user,
      },
    })
  } catch (error) {
    console.error("Error verifying session:", error)
    return Response.json({ user: null })
  }
}
