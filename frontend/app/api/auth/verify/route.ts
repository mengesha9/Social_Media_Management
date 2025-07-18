import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable } from "@squib/db"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams
  const token = searchParams.get("token")

  if (!token) {
    return NextResponse.redirect(new URL("/auth/verify?error=no-token", request.url))
  }

  try {
    // Verify the token corresponds to a valid user in our database
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, token),
    })

    if (!user) {
      return NextResponse.redirect(new URL("/auth/verify?error=invalid-token", request.url))
    }

    if (user.emailVerified) {
      // Already verified
      return NextResponse.redirect(new URL("/auth/verify?success=true&already=true", request.url))
    }

    // Update the user's email verification status in the database
    await db
      .update(usersTable)
      .set({ emailVerified: true })
      .where(eq(usersTable.id, token))

    // Try to update Supabase auth metadata if user is signed in
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    if (data.user && data.user.id === token) {
      await supabase.auth.updateUser({
        data: {
          we_verified_email: true,
        },
      })
    }

    return NextResponse.redirect(new URL("/auth/verify?success=true", request.url))
  } catch (error) {
    console.error("Exception during email verification:", error)
    return NextResponse.redirect(new URL("/auth/verify?error=failed", request.url))
  }
}