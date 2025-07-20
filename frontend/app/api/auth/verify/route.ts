import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable } from "@squib/db"
import { redirect } from "next/navigation"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get("token")

  if (!token) {
    // Redirect to verify page with error
    redirect("/auth/verify?error=no-token")
  }

  // Verify the token corresponds to a valid user in our database
  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, token),
  })

  if (!user) {
    // Redirect to verify page with error
    redirect("/auth/verify?error=invalid-token")
  }

  if (user.emailVerified) {
    // Already verified - redirect to success page
    redirect("/auth/verify/success?already=true")
  }

  try {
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
  } catch (error) {
    console.error("Failed to update email verification status:", error)
    // Redirect to verify page with error
    redirect("/auth/verify?error=failed")
  }

  // Redirect to success page
  redirect("/auth/verify/success")
}