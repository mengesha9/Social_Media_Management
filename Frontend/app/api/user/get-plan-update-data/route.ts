import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { eq } from "@squib/db"
import { db, usersTable } from "@squib/db"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  console.log("API route called: get-plan-update-data")
  
  const { searchParams } = new URL(request.url)
  const target = searchParams.get("target")
  
  console.log("Target plan:", target)

  if (!target) {
    console.log("Error: Target plan is required")
    return NextResponse.json(
      { error: "Target plan is required", data: null },
      { status: 400 }
    )
  }

  console.log("Getting user info...")
  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    console.log("Error getting user info:", error)
    return NextResponse.json(
      { error: "User not found", data: null },
      { status: 500 }
    )
  }

  console.log("User found:", { id: user.id, plan: user.plan, metadata: user.metadata })

  try {
    console.log("Updating user plan in database...")
    await db
      .update(usersTable)
      .set({
        plan: target as "monthly" | "free",
      })
      .where(eq(usersTable.id, user.id))

    console.log("Database update successful")

    if (user.metadata?.pending_access === 0) {
      console.log("Updating supabase metadata...")
      const supabase = await createClient()
      const { error: supabaseError } = await supabase.auth.updateUser({
        data: {
          ...user.metadata,
          pending_access: 1,
        },
      })
      if (supabaseError) {
        console.error("Supabase update error:", supabaseError)
        return NextResponse.json(
          { error: "Failed to update user metadata", data: null },
          { status: 500 }
        )
      }
      console.log("Supabase metadata update successful")
    } else {
      console.log("Skipping supabase metadata update (pending_access is not 0)")
    }

    console.log("Returning success response")
    return NextResponse.json({ data: true, error: null })
  } catch (dbError) {
    console.error("Database update error:", dbError)
    return NextResponse.json(
      { error: "Failed to update user plan", data: null },
      { status: 500 }
    )
  }
}
