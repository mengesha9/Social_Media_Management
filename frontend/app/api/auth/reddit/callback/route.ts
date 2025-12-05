import { createClient } from "@/lib/supabase/server"
import { updateRedditOAuthCredentials } from "@/mutations/credentials/updateRedditOAuthCredentials"
import { agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { exchangeCodeForTokens, getUserInfo } from "@squib/reddit-oauth"
import { headers } from "next/headers"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest) {
  const supabase = await createClient()

  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    const error = searchParams.get("error")

    // Get return URL from cookies for potential error redirects
    const returnUrl =
      request.cookies.get("reddit_oauth_return_url")?.value || "/dashboard/settings/platforms"

    // Handle OAuth error
    if (error) {
      logger.error("Reddit OAuth error", {
        area: "reddit",
        event: "oauth_callback_error",
        reason: error,
      })
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?status=error&reason=oauth_denied`, request.url),
      )
      // Clear cookies on error
      response.cookies.delete("reddit_oauth_state")
      response.cookies.delete("reddit_oauth_credentials_id")
      response.cookies.delete("reddit_oauth_return_url")
      response.cookies.delete("reddit_oauth_migration")
      return response
    }

    // Validate required parameters
    if (!code || !state) {
      logger.error("Missing code or state parameter", {
        area: "reddit",
        event: "oauth_callback_invalid_params",
      })
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?status=error&reason=invalid_callback`, request.url),
      )
      // Clear cookies on error
      response.cookies.delete("reddit_oauth_state")
      response.cookies.delete("reddit_oauth_credentials_id")
      response.cookies.delete("reddit_oauth_return_url")
      response.cookies.delete("reddit_oauth_migration")
      return response
    }

    // Get current user
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser()
    if (userError || !user) {
      logger.error("User not authenticated", { area: "reddit", event: "oauth_callback_no_user" })
      return NextResponse.json({ error: "authentication_required" }, { status: 401 })
    }

    // Verify state parameter from cookies
    const storedState = request.cookies.get("reddit_oauth_state")?.value
    if (state !== storedState) {
      logger.error("Invalid state parameter", {
        area: "reddit",
        event: "oauth_callback_state_mismatch",
      })
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?status=error&reason=invalid_state`, request.url),
      )
      response.cookies.delete("reddit_oauth_state")
      response.cookies.delete("reddit_oauth_credentials_id")
      response.cookies.delete("reddit_oauth_return_url")
      response.cookies.delete("reddit_oauth_migration")
      return response
    }

    // Get optional credentials ID and migration flag from cookies
    const credentialsId = request.cookies.get("reddit_oauth_credentials_id")?.value
    const isMigration = request.cookies.get("reddit_oauth_migration")?.value === "true"

    // Validate environment variables
    const clientId = process.env.REDDIT_CLIENT_ID
    const clientSecret = process.env.REDDIT_CLIENT_SECRET
    const hdrs = await headers()
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "localhost:3001"
    const proto =
      hdrs.get("x-forwarded-proto") || (process.env.NODE_ENV === "production" ? "https" : "http")
    const inferred = `${proto}://${host}/api/reddit/callback`
    const redirectUri = process.env.REDDIT_REDIRECT_URI || inferred

    if (!clientId || !clientSecret) {
      logger.error("Reddit OAuth configuration missing", {
        area: "reddit",
        event: "oauth_callback_missing_env",
      })
      return NextResponse.json({ error: "OAuth misconfigured" }, { status: 500 })
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(clientId, clientSecret, redirectUri, code)

    // Get user info from Reddit
    const userInfo = await getUserInfo(tokens.accessToken)

    // Store credentials in database
    const credentialsData = {
      client: "reddit" as const,
      username: userInfo.name,
      userId: userInfo.id,
      oauthData: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
        scope: tokens.scope,
      },
    }

    // Save OAuth credentials using the new function, passing credentials ID if available
    const { data: newCredentials, error: saveError } = await updateRedditOAuthCredentials(
      credentialsData,
      credentialsId,
    )

    if (saveError || !newCredentials) {
      logger.error("Failed to save Reddit OAuth credentials", {
        area: "reddit",
        event: "oauth_callback_save_failed",
        reason: saveError,
      })
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?status=error&reason=save_failed`, request.url),
      )
      response.cookies.delete("reddit_oauth_state")
      response.cookies.delete("reddit_oauth_credentials_id")
      response.cookies.delete("reddit_oauth_return_url")
      response.cookies.delete("reddit_oauth_migration")
      return response
    }

    // If this was a re-authentication (credentialsId provided), clear agent status reason
    if (credentialsId) {
      try {
        await db
          .update(agentsTable)
          .set({
            statusReason: null,
            lastActivity: new Date(),
          })
          .where(eq(agentsTable.credentialsId, credentialsId))

        logger.info("Cleared agent status reason for Reddit re-authentication", {
          area: "reddit",
          event: "oauth_callback_cleared_status",
          credentialsId,
        })
      } catch (error) {
        logger.error("Failed to clear agent status reason", {
          area: "reddit",
          event: "oauth_callback_clear_status_failed",
          reason: error instanceof Error ? error.message : String(error),
        })
        // Don't fail the whole flow if this fails, just log it
      }
    }

    // Create response and clear temporary cookies
    const response = NextResponse.redirect(new URL(`${returnUrl}?status=success`, request.url))
    response.cookies.delete("reddit_oauth_state")
    response.cookies.delete("reddit_oauth_credentials_id")
    response.cookies.delete("reddit_oauth_return_url")
    response.cookies.delete("reddit_oauth_migration")

    logger.info("Reddit OAuth callback successful", {
      area: "reddit",
      event: "oauth_callback_success",
      username: userInfo.name,
      credentialsId: newCredentials.id,
      isMigration,
    })

    return response
  } catch (error) {
    logger.error("Reddit OAuth callback error", {
      area: "reddit",
      event: "oauth_callback_error_unhandled",
      reason: error instanceof Error ? error.message : String(error),
    })
    // Get return URL from cookies for error case
    const returnUrl =
      request.cookies.get("reddit_oauth_return_url")?.value || "/dashboard/settings/platforms"

    // Create error response and clear cookies
    const response = NextResponse.redirect(
      new URL(`${returnUrl}?status=error&reason=connection_failed`, request.url),
    )
    response.cookies.delete("reddit_oauth_state")
    response.cookies.delete("reddit_oauth_credentials_id")
    response.cookies.delete("reddit_oauth_return_url")
    response.cookies.delete("reddit_oauth_migration")

    return response
  }
}
