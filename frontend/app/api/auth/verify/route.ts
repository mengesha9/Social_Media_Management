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
        method: "GET",
      })
      redirect("/auth/verify?error=no-token")
    }

    userId = token

    logger.info("Processing email verification", {
      route: "/api/auth/verify",
      method: "GET",
      userId,
    })

    // Verify the token corresponds to a valid user in our database
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, token),
    })

    if (!user) {
      logger.warn("Invalid token for email verification", {
        route: "/api/auth/verify",
        method: "GET",
        userId,
      })
      redirect("/auth/verify?error=invalid-token")
    }

    if (user.emailVerified) {
      logger.info("Email already verified", {
        route: "/api/auth/verify",
        method: "GET",
        userId,
      })
      redirect("/auth/verify/success?already=true")
    }

    // Update the user's email verification status in the database
    await db.update(usersTable).set({ emailVerified: true }).where(eq(usersTable.id, token))

    logger.info("Email verification status updated in database", {
      route: "/api/auth/verify",
      method: "GET",
      userId,
    })

    // Track email verification for referral milestone
    try {
      const expressUrl = process.env.EXPRESS_URL
      const expressSecret = process.env.EXPRESS_SECRET

      if (expressUrl && expressSecret) {
        logger.info("Calling referral milestone API", {
          expressUrl,
          userId: token,
        })

        const response = await fetch(`${expressUrl}/referrals/milestone/verified`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Express-Secret": expressSecret,
          },
          body: JSON.stringify({ userId: token }),
        })

        if (!response.ok) {
          const errorText = await response.text()
          logger.error("Referral milestone API returned error", {
            status: response.status,
            statusText: response.statusText,
            error: errorText,
            userId: token,
          })
        } else {
          const result = await response.json().catch(() => ({}))
          logger.info("Referral milestone tracked successfully", {
            userId: token,
            result,
          })
        }
      } else {
        logger.warn("Express URL or secret not configured, skipping referral milestone tracking", {
          hasExpressUrl: !!expressUrl,
          hasExpressSecret: !!expressSecret,
          userId: token,
        })
      }
    } catch (referralError) {
      // Don't fail verification if referral tracking fails
      logger.error("Error tracking referral verification milestone", {
        error: referralError instanceof Error ? referralError.message : String(referralError),
        stack: referralError instanceof Error ? referralError.stack : undefined,
        userId: token,
      })
    }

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
        userId,
      })
    }

    logger.info("Email verification successful", {
      route: "/api/auth/verify",
      method: "GET",
      userId,
    })

    redirect("/auth/verify/success")
  } catch (error) {
    logger.error("Failed to process email verification", {
      route: "/api/auth/verify",
      method: "GET",
      userId,
      error: error instanceof Error ? error.message : "Unknown error",
      stack: error instanceof Error ? error.stack : undefined,
    })
    redirect("/auth/verify?error=failed")
  }
}
