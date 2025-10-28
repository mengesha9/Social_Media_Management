import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { NextResponse } from "next/server"


export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get("code")
  const next = searchParams.get("next") ?? "/dashboard/settings"

  if (code) {
    const supabase = await createClient()
    
    const { data, error } = await supabase.auth.exchangeCodeForSession(code)
    
    if (error) {
      logger.error("Failed to exchange code for session", {
        error: error.message,
        code: code.substring(0, 10) + "...",
      })
      return NextResponse.redirect(`${origin}/auth/error`)
    }

    if (data.user) {
     
      const newEmail = data.user.email
      const userId = data.user.id

      if (newEmail) {
        try {
          // Get current user from database
          const currentUser = await db.query.usersTable.findFirst({
            where: eq(usersTable.id, userId),
          })

          if (currentUser && currentUser.email !== newEmail) {
            // Email has changed - update database
            await db
              .update(usersTable)
              .set({ email: newEmail })
              .where(eq(usersTable.id, userId))

            logger.info("Email updated in database after confirmation", {
              userId,
              oldEmail: currentUser.email,
              newEmail,
            })
          }
        } catch (dbError) {
          logger.error("Failed to update email in database", {
            error: dbError instanceof Error ? dbError.message : "Unknown error",
            userId,
            newEmail,
          })
        }
      }

      // Redirect to the specified next URL
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  // If no code provided or exchange failed, redirect to error page
  return NextResponse.redirect(`${origin}/auth/error`)
}

