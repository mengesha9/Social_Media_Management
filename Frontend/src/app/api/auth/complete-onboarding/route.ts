import { onboardingSchema } from "@/features/agents/lib/schemas"
import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin"
import { cookies } from "next/headers"
import { NextRequest, NextResponse } from "next/server"

export async function POST(req: NextRequest) {
  try {
    const data = await req.json()
    console.log("Received onboarding data:", data)

    const store = await cookies()
    const token = store.get("session")
    console.log("Session cookie present:", !!token)

    const { error } = onboardingSchema.safeParse(data)
    if (error) {
      console.error("Schema validation error:", error)
      return NextResponse.json({ error: error.message }, { status: 400 })
    }

    if (!token) {
      console.error("No session token found")
      return NextResponse.json({ error: "No token found" }, { status: 401 })
    }

    try {
      const decodedToken = await adminAuth.verifySessionCookie(token.value)
      console.log("Decoded token:", decodedToken.uid)

      // save data to firestore
      const user = await adminDb.collection("users").doc(decodedToken.uid).get()
      console.log("User exists:", user.exists)

      if (!user.exists) {
        // If user doesn't exist in Firestore, create it
        await adminDb
          .collection("users")
          .doc(decodedToken.uid)
          .set({
            email: decodedToken.email,
            onboarding: {
              industry: data.industry,
              hours: data.hours,
              socialChannels: data.socialChannels,
              priorities: data.priorities,
            },
          })
      } else {
        // Update existing user
        await user.ref.update({
          onboarding: {
            industry: data.industry,
            hours: data.hours,
            socialChannels: data.socialChannels,
            priorities: data.priorities,
          },
        })
      }

      // set user claim completed_onboarding to true
      await adminAuth.setCustomUserClaims(decodedToken.uid, {
        completed_onboarding: true,
      })

      return NextResponse.json({ message: "Onboarding completed" })
    } catch (tokenError) {
      console.error("Token verification error:", tokenError)
      return NextResponse.json({ error: "Invalid token" }, { status: 401 })
    }
  } catch (error) {
    console.error("Server error:", error)
    return NextResponse.json(
      { error: "Internal server error", details: error },
      { status: 500 }
    )
  }
}
