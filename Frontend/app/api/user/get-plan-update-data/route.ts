import { getUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { NextResponse } from "next/server"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const target = searchParams.get("target")

  const { data: user, error } = await getUserInfo()

  if (error || !user) {
    return NextResponse.json(
      { error: "User not found", data: null },
      { status: 500 }
    )
  }

  if (user.plan === target) {
    if (user.metadata.pending_access === 0) {
      const supabase = await createClient()
      const { error: supabaseError } = await supabase.auth.updateUser({
        data: {
          ...user.metadata,
          pending_access: 1,
        },
      })
      if (supabaseError) {
        console.error(supabaseError)
        return NextResponse.json(
          { error: "Failed to update user", data: null },
          { status: 500 }
        )
      }
    }
    return NextResponse.json({ data: true, error: null })
  } else {
    return NextResponse.json({ data: false, error: null })
  }
}
