import { adminAuth, adminDb } from "@/lib/firebase/firebase-admin"
import { NextRequest } from "next/server"
import { NextResponse } from "next/server"
import { z } from "zod"

const signUpSchema = z.object({
  name: z.string().min(2, { message: "Name required" }),
  email: z.string().email({ message: "Email address required" }),
  uid: z.string(),
  role: z.enum(["agent", "contractor", "company"]),
})

export async function POST(req: NextRequest) {
  const data = await req.json()

  const { error } = signUpSchema.safeParse(data)

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 })
  }

  try {
    await adminAuth.setCustomUserClaims(data.uid, {
      access_agents: true,
      access_marketplace: false,
      completed_onboarding: false,
    })
    await adminDb.collection("users").doc(data.uid).set({
      access_agents: true,
      access_marketplace: false,
      email: data.email,
      name: data.name,
    })
    return NextResponse.json({ message: "Registration successful" })
  } catch (error) {
    console.log(error)
    return NextResponse.json(
      { error: "Registration failed", details: error },
      { status: 400 }
    )
  }
}
