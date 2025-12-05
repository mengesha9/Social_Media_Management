import { createClient } from "@/lib/supabase/server"
import { autoMapCredentials } from "@/mutations/credentials/autoMapCredentials"
import { updateRedditOAuthCredentials } from "@/mutations/credentials/updateRedditOAuthCredentials"
import { agentsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { exchangeCodeForTokens, getUserInfo } from "@squib/reddit-oauth"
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
      logger.error("Reddit OAuth error:", { error })
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=oauth_denied`, request.url),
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
      logger.error("Missing code or state parameter")
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=invalid_callback`, request.url),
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
      logger.error("User not authenticated:", { error: userError })
      return NextResponse.redirect(
        new URL("/accounts/sign-in?error=authentication_required", request.url),
      )
    }

    // Verify state parameter from cookies
    const storedState = request.cookies.get("reddit_oauth_state")?.value
    if (state !== storedState) {
      logger.error("Invalid state parameter")
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=invalid_state`, request.url),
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
    const redirectUri =
      process.env.REDDIT_REDIRECT_URI || "http://localhost:3001/auth/reddit/callback"

    if (!clientId || !clientSecret) {
      throw new Error("Reddit OAuth configuration missing")
    }

    // Exchange code for tokens
    const tokens = await exchangeCodeForTokens(clientId, clientSecret, code, redirectUri)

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
      logger.error("Failed to save Reddit OAuth credentials:", { error: saveError })
      const response = NextResponse.redirect(new URL(`${returnUrl}?error=save_failed`, request.url))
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

        logger.info("Cleared agent status reason for Reddit re-authentication", { credentialsId })
      } catch (error) {
        logger.error("Failed to clear agent status reason:", { error })
        // Don't fail the whole flow if this fails, just log it
      }
    }

    // Attempt auto-mapping if this is a new credential (not re-auth or migration)
    let autoMappedAgentName: string | null = null
    if (!credentialsId && !isMigration && newCredentials) {
      const autoMapResult = await autoMapCredentials(user.id, newCredentials.id, "reddit")
      if (autoMapResult.mapped) {
        autoMappedAgentName = autoMapResult.agentName
      }
    }

    // Create response and clear temporary cookies
    const successParam = isMigration ? "reddit_migrated" : "reddit_connected"
    let redirectUrl = `${returnUrl}?success=${successParam}`

    // Add auto-mapping parameters if applicable
    if (autoMappedAgentName) {
      redirectUrl += `&autoMapped=true&agent=${encodeURIComponent(autoMappedAgentName)}`
    }

    const response = NextResponse.redirect(new URL(redirectUrl, request.url))
    response.cookies.delete("reddit_oauth_state")
    response.cookies.delete("reddit_oauth_credentials_id")
    response.cookies.delete("reddit_oauth_return_url")
    response.cookies.delete("reddit_oauth_migration")

    logger.info("Reddit OAuth callback successful", {
      username: userInfo.name,
      credentialsId: newCredentials.id,
      isMigration,
    })

    return response
  } catch (error) {
    logger.error("Reddit OAuth callback error:", { error })
    // Get return URL from cookies for error case
    const returnUrl =
      request.cookies.get("reddit_oauth_return_url")?.value || "/dashboard/settings/platforms"

    // Create error response and clear cookies
    const response = NextResponse.redirect(
      new URL(`${returnUrl}?error=connection_failed`, request.url),
    )
    response.cookies.delete("reddit_oauth_state")
    response.cookies.delete("reddit_oauth_credentials_id")
    response.cookies.delete("reddit_oauth_return_url")
    response.cookies.delete("reddit_oauth_migration")

    return response
  }
}
