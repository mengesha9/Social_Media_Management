import { getUserInfo as getDbUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { acceptAgencyInvite } from "@/mutations/agency/acceptAgencyInvite"
import { validateAgencyInvite } from "@/mutations/agency/validateAgencyInvite"
import { updateRedditOAuthCredentials } from "@/mutations/credentials/updateRedditOAuthCredentials"
import { agentsTable, and, credentialsTable, db, eq } from "@squib/db"
import logger from "@squib/logger"
import { exchangeCodeForTokens, getUserInfo } from "@squib/reddit-oauth"
import { headers } from "next/headers"
import { NextRequest, NextResponse } from "next/server"

// Helper to clear all OAuth cookies
function clearOAuthCookies(response: NextResponse) {
  response.cookies.delete("reddit_oauth_state")
  response.cookies.delete("reddit_oauth_credentials_id")
  response.cookies.delete("reddit_oauth_return_url")
  response.cookies.delete("reddit_oauth_migration")
  response.cookies.delete("reddit_oauth_context")
  response.cookies.delete("reddit_oauth_invite_token")
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()

  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    const error = searchParams.get("error")

    // Get context and return URL from cookies
    const oauthContext = request.cookies.get("reddit_oauth_context")?.value as
      | "organization"
      | undefined
    const defaultReturnUrl =
      oauthContext === "organization"
        ? "/dashboard/organization/platforms"
        : "/dashboard/settings/platforms"
    const returnUrl = request.cookies.get("reddit_oauth_return_url")?.value || defaultReturnUrl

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
      clearOAuthCookies(response)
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
      clearOAuthCookies(response)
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

    const inviteToken = request.cookies.get("reddit_oauth_invite_token")?.value
    let invite: any = null
    let oauthContextWithInvite = oauthContext

    if (inviteToken) {
      const { data: inviteData, error: inviteError } = await validateAgencyInvite(inviteToken)
      if (inviteError || !inviteData) {
        const response = NextResponse.redirect(
          new URL(
            `/invite/${inviteToken}/error?reason=${encodeURIComponent(inviteError || "Invalid invite")}`,
            request.url,
          ),
        )
        clearOAuthCookies(response)
        return response
      }
      invite = inviteData
      oauthContextWithInvite = "organization"
    }

    // For organization context (non-invite), verify user has permission
    if (oauthContextWithInvite === "organization" && !invite) {
      const { data: dbUser } = await getDbUserInfo({
        withOrganization: true,
        withAgencyRole: true,
      })
      if (!dbUser?.agencyId) {
        logger.error("User is not part of an organization", {
          area: "reddit",
          event: "oauth_callback_no_organization",
        })
        const response = NextResponse.redirect(
          new URL(`${returnUrl}?status=error&reason=no_organization`, request.url),
        )
        clearOAuthCookies(response)
        return response
      }
      const userRole = dbUser.agencyRole?.role
      if (userRole !== "owner" && userRole !== "admin") {
        logger.error("User does not have permission to manage organization credentials", {
          area: "reddit",
          event: "oauth_callback_insufficient_permissions",
        })
        const response = NextResponse.redirect(
          new URL(`${returnUrl}?status=error&reason=insufficient_permissions`, request.url),
        )
        clearOAuthCookies(response)
        return response
      }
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
      clearOAuthCookies(response)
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

    // Check for duplicate account for invite flow
    let finalCredentialsId = credentialsId
    if (!finalCredentialsId && invite) {
      const existingCredentials = await db
        .select()
        .from(credentialsTable)
        .where(
          and(
            eq(credentialsTable.agencyId, invite.agencyId),
            eq(credentialsTable.client, "reddit"),
          ),
        )

      const duplicateCredential = existingCredentials.find((cred) => {
        const existingData = cred.data as { userId?: string; username?: string }
        return (
          existingData?.userId === userInfo.id ||
          existingData?.username?.toLowerCase() === userInfo.name.toLowerCase()
        )
      })

      if (duplicateCredential) {
        finalCredentialsId = duplicateCredential.id
      }
    }

    // Save OAuth credentials using the new function, passing credentials ID and context if available
    const { data: newCredentials, error: saveError } = await updateRedditOAuthCredentials(
      credentialsData,
      finalCredentialsId,
      oauthContextWithInvite,
      invite?.agencyId,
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
      clearOAuthCookies(response)
      return response
    }

    // Handle invite flow: link credentials to agent and create client access
    if (invite && newCredentials) {
      try {
        const agentId = invite.agentId
        if (agentId) {
          await db
            .update(agentsTable)
            .set({
              credentialsId: newCredentials.id,
              statusReason: null,
              lastActivity: new Date(),
              isDraft: false,
            })
            .where(eq(agentsTable.id, agentId))
        }

        await acceptAgencyInvite(invite.id, user.id, newCredentials.id, agentId || "")
      } catch (error) {
        logger.error("Failed to handle invite acceptance", {
          area: "reddit",
          event: "invite_acceptance_failed",
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    // If this was a re-authentication (credentialsId provided), clear agent status reason
    if (finalCredentialsId) {
      try {
        await db
          .update(agentsTable)
          .set({
            statusReason: null,
            lastActivity: new Date(),
          })
          .where(eq(agentsTable.credentialsId, finalCredentialsId))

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
    const redirectUrl = invite
      ? `/invite/${inviteToken}/oauth-complete`
      : `${returnUrl}?status=success`
    const response = NextResponse.redirect(new URL(redirectUrl, request.url))
    clearOAuthCookies(response)

    logger.info("Reddit OAuth callback successful", {
      area: "reddit",
      event: "oauth_callback_success",
      username: userInfo.name,
      credentialsId: newCredentials.id,
      isMigration,
      context: oauthContext || "user",
    })

    return response
  } catch (error) {
    logger.error("Reddit OAuth callback error", {
      area: "reddit",
      event: "oauth_callback_error_unhandled",
      reason: error instanceof Error ? error.message : String(error),
    })
    // Get context and return URL from cookies for error case
    const errorOauthContext = request.cookies.get("reddit_oauth_context")?.value
    const errorDefaultReturnUrl =
      errorOauthContext === "organization"
        ? "/dashboard/organization/platforms"
        : "/dashboard/settings/platforms"
    const errorReturnUrl =
      request.cookies.get("reddit_oauth_return_url")?.value || errorDefaultReturnUrl

    // Create error response and clear cookies
    const response = NextResponse.redirect(
      new URL(`${errorReturnUrl}?status=error&reason=connection_failed`, request.url),
    )
    clearOAuthCookies(response)

    return response
  }
}
