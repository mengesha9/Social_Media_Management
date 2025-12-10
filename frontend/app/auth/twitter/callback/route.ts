import { getUserInfo as getDbUserInfo } from "@/fetches/user/getUserInfo"
import { createClient } from "@/lib/supabase/server"
import { autoMapCredentials } from "@/mutations/credentials/autoMapCredentials"
import { updateTwitterOAuthCredentials } from "@/mutations/credentials/updateTwitterOAuthCredentials"
import { agentsTable, and, credentialsTable, db, eq, inArray } from "@squib/db"
import {
  exchangeCodeForTokens,
  getUserInfo,
  validateTwitterOAuthConfig,
} from "@squib/twitter-oauth"
import { NextRequest, NextResponse } from "next/server"

// Helper to clear all OAuth cookies
function clearOAuthCookies(response: NextResponse) {
  response.cookies.delete("twitter_oauth_state")
  response.cookies.delete("twitter_oauth_code_verifier")
  response.cookies.delete("twitter_oauth_credentials_id")
  response.cookies.delete("twitter_oauth_return_url")
  response.cookies.delete("twitter_oauth_migration")
  response.cookies.delete("twitter_oauth_context")
}

export async function GET(request: NextRequest) {
  const supabase = await createClient()

  try {
    const { searchParams } = new URL(request.url)
    const code = searchParams.get("code")
    const state = searchParams.get("state")
    const error = searchParams.get("error")

    // Get context and return URL from cookies
    const oauthContext = request.cookies.get("twitter_oauth_context")?.value as
      | "organization"
      | undefined
    const defaultReturnUrl =
      oauthContext === "organization"
        ? "/dashboard/organization/platforms"
        : "/dashboard/settings/platforms"
    const returnUrl = request.cookies.get("twitter_oauth_return_url")?.value || defaultReturnUrl

    // Handle OAuth error
    if (error) {
      console.error("OAuth error:", error)
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=oauth_denied`, request.url),
      )
      clearOAuthCookies(response)
      return response
    }

    // Validate required parameters
    if (!code || !state) {
      console.error("Missing code or state parameter")
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=invalid_callback`, request.url),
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
      console.error("User not authenticated:", userError)
      return NextResponse.redirect(
        new URL("/accounts/sign-in?error=authentication_required", request.url),
      )
    }

    // For organization context, verify user has permission
    if (oauthContext === "organization") {
      const { data: dbUser } = await getDbUserInfo({
        withOrganization: true,
        withAgencyRole: true,
      })
      if (!dbUser?.agencyId) {
        console.error("User is not part of an organization")
        const response = NextResponse.redirect(
          new URL(`${returnUrl}?error=no_organization`, request.url),
        )
        clearOAuthCookies(response)
        return response
      }
      const userRole = dbUser.agencyRole?.role
      if (userRole !== "owner" && userRole !== "admin") {
        console.error("User does not have permission to manage organization credentials")
        const response = NextResponse.redirect(
          new URL(`${returnUrl}?error=insufficient_permissions`, request.url),
        )
        clearOAuthCookies(response)
        return response
      }
    }

    // Verify state parameter from cookies
    const storedState = request.cookies.get("twitter_oauth_state")?.value
    if (state !== storedState) {
      console.error("Invalid state parameter")
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=invalid_state`, request.url),
      )
      clearOAuthCookies(response)
      return response
    }

    // Get code verifier from cookies
    const codeVerifier = request.cookies.get("twitter_oauth_code_verifier")?.value
    if (!codeVerifier) {
      console.error("Missing code verifier")
      const response = NextResponse.redirect(
        new URL(`${returnUrl}?error=missing_verifier`, request.url),
      )
      clearOAuthCookies(response)
      return response
    }

    // Get optional credentials ID and migration flag from cookies (returnUrl already defined above)
    const credentialsId = request.cookies.get("twitter_oauth_credentials_id")?.value
    const isMigration = request.cookies.get("twitter_oauth_migration")?.value === "true"

    // Validate environment variables and exchange code for tokens
    const config = validateTwitterOAuthConfig()

    const tokens = await exchangeCodeForTokens(
      config.clientId,
      config.clientSecret,
      config.redirectUri,
      code,
      codeVerifier,
    )

    // Get user info from Twitter
    const userInfo = await getUserInfo(tokens.access_token)

    // Check for duplicate account (only for new accounts, not re-authentication)
    if (!credentialsId) {
      // For organization context, check organization credentials; for user context, check user credentials
      type CredentialRow = typeof credentialsTable.$inferSelect
      let existingCredentials: CredentialRow[] = []
      if (oauthContext === "organization") {
        const { data: dbUser } = await getDbUserInfo({ withOrganization: true })
        if (dbUser?.agencyId) {
          existingCredentials = await db
            .select()
            .from(credentialsTable)
            .where(
              and(
                eq(credentialsTable.agencyId, dbUser.agencyId),
                eq(credentialsTable.client, "twitter"),
              ),
            )
        }
      } else {
        existingCredentials = await db
          .select()
          .from(credentialsTable)
          .where(and(eq(credentialsTable.userId, user.id), eq(credentialsTable.client, "twitter")))
      }

      for (const existingCredential of existingCredentials) {
        const existingData = existingCredential.data as {
          oauthData?: { userId: string }
          username?: string
        }

        if (existingData?.oauthData?.userId === userInfo.data.id) {
          const response = NextResponse.redirect(
            new URL(`${returnUrl}?error=duplicate_account`, request.url),
          )
          clearOAuthCookies(response)
          return response
        }

        if (
          !existingData?.oauthData &&
          existingData?.username?.toLowerCase() === userInfo.data.username.toLowerCase()
        ) {
          const response = NextResponse.redirect(
            new URL(`${returnUrl}?error=duplicate_account`, request.url),
          )
          clearOAuthCookies(response)
          return response
        }
      }
    }

    // Store credentials in database (tokens will be stored separately in oauthTokensTable)
    const credentialsData = {
      client: "twitter" as const,
      username: userInfo.data.username,
      email: userInfo.data.email || userInfo.data.username + "@twitter.oauth",
      ...(userInfo.data.profile_image_url &&
      typeof userInfo.data.profile_image_url === "string" &&
      userInfo.data.profile_image_url.trim() !== ""
        ? { profileImageUrl: userInfo.data.profile_image_url }
        : {}),
      oauthData: {
        clientId: config.clientId,
        userId: userInfo.data.id,
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: new Date(Date.now() + tokens.expires_in * 1000),
        scope: tokens.scope,
      },
    }

    // Save OAuth credentials using the new function, passing credentials ID and context if available
    const { data: newCredentials, error: saveError } = await updateTwitterOAuthCredentials(
      credentialsData,
      credentialsId,
      oauthContext,
    )

    if (saveError || !newCredentials) {
      console.error("Failed to save OAuth credentials:", saveError)
      const response = NextResponse.redirect(new URL(`${returnUrl}?error=save_failed`, request.url))
      clearOAuthCookies(response)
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
      } catch (error) {
        console.error("Failed to clear agent status reason:", error)
        // Don't fail the whole flow if this fails, just log it
      }
    }

    // If this was a migration, find agents with old Twitter credentials and reassign them
    if (isMigration && newCredentials) {
      try {
        await db.transaction(async (tx) => {
          // Find agents that belong to this user and have old Twitter credentials
          const userAgents = await tx
            .select({
              id: agentsTable.id,
              credentialsId: agentsTable.credentialsId,
            })
            .from(agentsTable)
            .where(eq(agentsTable.userId, user.id))

          if (userAgents.length > 0) {
            const credentialIds = userAgents.map((agent) => agent.credentialsId).filter(Boolean)

            if (credentialIds.length > 0) {
              // Find old Twitter credentials that need migration
              const oldCredentials = await tx
                .select()
                .from(credentialsTable)
                .where(
                  and(eq(credentialsTable.userId, user.id), eq(credentialsTable.client, "twitter")),
                )

              const oldTwitterCredentials = oldCredentials.filter((cred) => {
                const data = cred.data as any
                return (
                  data.client === "twitter" &&
                  !("oauthData" in data) &&
                  ("password" in data || "cookieData" in data)
                )
              })

              if (oldTwitterCredentials.length > 0) {
                // Find agents using old Twitter credentials and reassign them to new OAuth credentials
                const agentsToMigrate = userAgents.filter((agent) =>
                  oldTwitterCredentials.some((oldCred) => oldCred.id === agent.credentialsId),
                )

                if (agentsToMigrate.length > 0) {
                  await tx
                    .update(agentsTable)
                    .set({
                      credentialsId: newCredentials.id,
                      statusReason: null,
                      lastActivity: new Date(),
                    })
                    .where(
                      inArray(
                        agentsTable.id,
                        agentsToMigrate.map((agent) => agent.id),
                      ),
                    )
                }
              }
            }
          }
        })
      } catch (error) {
        console.error("Failed to migrate agents to OAuth credentials:", error)
        // Don't fail the whole flow if migration fails, just log it
      }
    }

    // Attempt auto-mapping if this is a new credential (not re-auth or migration)
    let autoMappedAgentName: string | null = null
    if (!credentialsId && !isMigration && newCredentials) {
      const autoMapResult = await autoMapCredentials(user.id, newCredentials.id, "twitter")
      if (autoMapResult.mapped) {
        autoMappedAgentName = autoMapResult.agentName
      }
    }

    // Create response and clear temporary cookies
    const successParam = isMigration ? "twitter_migrated" : "twitter_connected"
    let redirectUrl = `${returnUrl}?success=${successParam}`

    // Add auto-mapping parameters if applicable
    if (autoMappedAgentName) {
      redirectUrl += `&autoMapped=true&agent=${encodeURIComponent(autoMappedAgentName)}`
    }

    const response = NextResponse.redirect(new URL(redirectUrl, request.url))
    clearOAuthCookies(response)

    return response
  } catch (error) {
    console.error("OAuth callback error:", error)
    // Get context and return URL from cookies for error case
    const errorOauthContext = request.cookies.get("twitter_oauth_context")?.value
    const errorDefaultReturnUrl =
      errorOauthContext === "organization"
        ? "/dashboard/organization/platforms"
        : "/dashboard/settings/platforms"
    const errorReturnUrl =
      request.cookies.get("twitter_oauth_return_url")?.value || errorDefaultReturnUrl

    // Create error response and clear cookies
    const response = NextResponse.redirect(
      new URL(`${errorReturnUrl}?error=connection_failed`, request.url),
    )
    clearOAuthCookies(response)

    return response
  }
}
