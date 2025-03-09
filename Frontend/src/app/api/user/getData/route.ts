import { createClient } from "@/lib/utils/supabase/server"
import { NextResponse } from "next/server"
import { db } from "@/db"
import { usersTable } from "@/db/schema/user/user-schema"
import { eq } from "drizzle-orm"

export async function GET() {
  try {
    // Create server-side Supabase client
    const supabase = await createClient()
    
    // Get authenticated user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    
    if (authError || !user) {
      console.log("Auth error:", authError)
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 })
    }

    // Get user data from public.users table
    const userData = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, user.id)
    })

    if (!userData) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json(userData)
  } catch (error) {
    console.error("API Error:", error)
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}