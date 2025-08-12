import { createClient } from "@/lib/supabase/server"
import { db, eq, usersTable } from "@squib/db"
import logger from "@squib/logger"
import { redirect } from "next/navigation"

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const token = searchParams.get("token")
  let userId: string | undefined

  try {
    if (!token) {
      logger.warn("Email verification attempted without token", {
        route: "/api/auth/verify",
        method: "GET"
      })
      redirect("/auth/verify?error=no-token")
    }

    userId = token

    logger.info("Processing email verification", {
      route: "/api/auth/verify",
      method: "GET",
      userId
    })

    // Verify the token corresponds to a valid user in our database
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, token),
    })

    if (!user) {
      logger.warn("Invalid token for email verification", {
        route: "/api/auth/verify",
        method: "GET",
        userId
      })
      redirect("/auth/verify?error=invalid-token")
    }

    if (user.emailVerified) {
      logger.info("Email already verified", {
        route: "/api/auth/verify",
        method: "GET",
        userId
      })
      redirect("/auth/verify/success?already=true")
    }

    // Update the user's email verification status in the database
    await db
      .update(usersTable)
      .set({ emailVerified: true })
      .where(eq(usersTable.id, token))

    logger.info("Email verification status updated in database", {
      route: "/api/auth/verify",
      method: "GET",
      userId
    })

    // Try to update Supabase auth metadata if user is signed in
    const supabase = await createClient()
    const { data } = await supabase.auth.getUser()
    if (data.user && data.user.id === token) {
      await supabase.auth.updateUser({
        data: {
          we_verified_email: true,
        },
      })
      logger.info("Supabase auth metadata updated", {
        route: "/api/auth/verify",
        method: "GET",
        userId
      })
    }

    logger.info("Email verification successful", {
      route: "/api/auth/verify",
      method: "GET",
      userId
    })

    redirect("/auth/verify/success")
  } catch (error) {
    logger.error("Failed to process email verification", { 
      route: "/api/auth/verify", 
      method: "GET", 
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined
    })
    redirect("/auth/verify?error=failed")
  }
}