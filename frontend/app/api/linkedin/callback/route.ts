import { getUserInfo } from "@/fetches/user/getUserInfo"
import { acceptAgencyInvite } from "@/mutations/agency/acceptAgencyInvite"
import { validateAgencyInvite } from "@/mutations/agency/validateAgencyInvite"
import { autoMapCredentials } from "@/mutations/credentials/autoMapCredentials"
import { agentsTable, and, credentialsTable, db, eq, LinkedInCredentials, sql } from "@squib/db"
import { encryptToken } from "@squib/encryption"
import logger from "@squib/logger"
import { revalidatePath } from "next/cache"
import { NextRequest, NextResponse } from "next/server"
// don't delete above, its to prevent caching

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const code = url.searchParams.get("code")
  const stateParam = url.searchParams.get("state")

  if (!code) {
    return NextResponse.json({ error: "Authorization code not found." }, { status: 400 })
  }

  // Parse state to determine action and context
  let state = {
    action: "add" as "add" | "update",
    credentialId: undefined as string | undefined,
    context: undefined as "organization" | undefined,
    inviteToken: undefined as string | undefined,
    returnUrl: undefined as string | undefined,
  }
  if (stateParam) {
    try {
      state = JSON.parse(decodeURIComponent(stateParam))
    } catch (e) {
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("Failed to parse state parameter in LinkedIn callback", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        error: e instanceof Error ? e.message : String(e),
        stack: e instanceof Error ? e.stack : undefined,
        timestamp: new Date().toISOString(),
      })
    }
  }

  let invite: any = null
  if (state.inviteToken) {
    const { data: inviteData, error: inviteError } = await validateAgencyInvite(state.inviteToken)
    if (inviteError || !inviteData) {
      return NextResponse.redirect(
        new URL(
          `/invite/${state.inviteToken}/error?reason=${encodeURIComponent(inviteError || "Invalid invite")}`,
          req.url,
        ),
      )
    }
    invite = inviteData
    state.context = "organization"
  }

  const defaultReturnUrl =
    state.context === "organization"
      ? "/dashboard/organization/platforms"
      : "/dashboard/settings/platforms"

  try {
    let redirectUrl = "http://localhost:3001"
    if (process.env.NEXT_PUBLIC_APP_URL) {
      redirectUrl = process.env.NEXT_PUBLIC_APP_URL
    } else {
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("NEXT_PUBLIC_APP_URL is not set", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        timestamp: new Date().toISOString(),
      })
    }

    // LEG 2: Exchange authorization code for an access token using fetch
    const tokenParams = new URLSearchParams({
      grant_type: "authorization_code",
      code: code,
      redirect_uri: `${redirectUrl}/api/linkedin/callback`,
      client_id: process.env.NEXT_PUBLIC_LINKEDIN_CLIENT_ID!,
      client_secret: process.env.LINKEDIN_CLIENT_SECRET!,
    })

    const tokenResponse = await fetch("https://www.linkedin.com/oauth/v2/accessToken", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: tokenParams.toString(),
    })

    if (!tokenResponse.ok) {
      const errorBody = await tokenResponse.json()
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("Failed to get LinkedIn token", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        errorBody,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json(errorBody, { status: 500 })
    }

    const tokens = await tokenResponse.json()
    const { access_token, expires_in, scope, refresh_token, refresh_token_expires_in } = tokens
    const expiresAt = new Date(Date.now() + expires_in * 1000)
    const refreshTokenExpiresAt = new Date(Date.now() + refresh_token_expires_in * 1000)

    if (!access_token || !scope || !expires_in || !refresh_token || !refresh_token_expires_in) {
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("Missing required tokens from LinkedIn API", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        missing: [
          !access_token && "access_token",
          !scope && "scope",
          !expires_in && "expires_in",
          !refresh_token && "refresh_token",
          !refresh_token_expires_in && "refresh_token_expires_in",
        ].filter(Boolean),
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json(
        { error: "Missing required tokens from LinkedIn API" },
        { status: 500 },
      )
    }

    // Get user profile from LinkedIn (including vanityName for profile URL)
    const userProfileResponse = await fetch(
      "https://api.linkedin.com/v2/me?projection=(id,localizedFirstName,localizedLastName,vanityName,profilePicture(displayImage~digitalmediaAsset:playableStreams))",
      {
        headers: { Authorization: `Bearer ${access_token}` },
      },
    )

    if (!userProfileResponse.ok) {
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("Failed to get LinkedIn user profile", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        status: userProfileResponse.status,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "Failed to get user profile" }, { status: 500 })
    }

    const profile = await userProfileResponse.json()

    if (!profile.id) {
      const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
      logger.error("LinkedIn profile missing id field", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: userData?.id || "unknown",
        userEmail: userData?.email || "unknown",
        profile: profile,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "Invalid profile data from LinkedIn" }, { status: 500 })
    }

    // add this data to the linkedin credentials table for the user

    const { data: dbUser, error: userError } = await getUserInfo({
      withCredentials: true,
      withOrganization: state.context === "organization",
      withAgencyRole: state.context === "organization",
    })
    if (userError || !dbUser) {
      return NextResponse.json({ error: "Failed to get user info" }, { status: 500 })
    }

    // For organization context (non-invite), verify user has permission
    if (state.context === "organization" && !invite) {
      if (!dbUser.agencyId) {
        return NextResponse.redirect(new URL(`${defaultReturnUrl}?error=no_organization`, req.url))
      }
      const userRole =
        "agencyRole" in dbUser ? (dbUser.agencyRole as { role: string } | null)?.role : null
      if (userRole !== "owner" && userRole !== "admin") {
        return NextResponse.redirect(
          new URL(`${defaultReturnUrl}?error=insufficient_permissions`, req.url),
        )
      }
    }

    const encryptedAccessToken = encryptToken(access_token)
    if (!encryptedAccessToken) {
      logger.error("Encryption failed for LinkedIn access token", {
        endpoint: "/api/linkedin/callback",
        method: "GET",
        userId: dbUser.id,
        userEmail: dbUser.email,
        timestamp: new Date().toISOString(),
      })
      return NextResponse.json({ error: "Encryption failed" }, { status: 500 })
    }

    let newCredentialId: string | undefined
    let autoMappedAgentName: string | null = null

    if (state.action === "update" && state.credentialId) {
      // Update specific credential
      await db
        .update(credentialsTable)
        .set({
          data: {
            client: "linkedin",
            name: profile.localizedFirstName + " " + profile.localizedLastName,
            picture: profile.profilePicture?.displayImage || null,
            email: profile.email,
            linkedinId: profile.id,
            vanityName: profile.vanityName || undefined,
            idToken: refresh_token,
            refreshToken: refresh_token,
            refreshTokenExpiresAt: refreshTokenExpiresAt,
            accessToken: encryptedAccessToken,
            expiresAt: expiresAt,
            scope: scope,
          } as LinkedInCredentials,
          updatedAt: new Date(),
        })
        .where(
          and(eq(credentialsTable.id, state.credentialId), eq(credentialsTable.userId, dbUser.id)),
        )
    } else {
      // Check for duplicate LinkedIn account
      // For organization context, check organization credentials; otherwise check user credentials
      let existingAccount
      const agencyIdToCheck = invite?.agencyId || dbUser.agencyId

      if (invite && agencyIdToCheck) {
        existingAccount = await db.query.credentialsTable.findFirst({
          where: and(
            eq(credentialsTable.agencyId, agencyIdToCheck),
            eq(credentialsTable.client, "linkedin"),
            sql`data->>'linkedinId' = ${profile.id}`,
          ),
        })

        if (existingAccount) {
          newCredentialId = existingAccount.id
          await db
            .update(credentialsTable)
            .set({
              data: {
                client: "linkedin",
                name: profile.localizedFirstName + " " + profile.localizedLastName,
                picture: profile.profilePicture?.displayImage || null,
                email: profile.email,
                linkedinId: profile.id,
                vanityName: profile.vanityName || undefined,
                idToken: refresh_token,
                refreshToken: refresh_token,
                refreshTokenExpiresAt: refreshTokenExpiresAt,
                accessToken: encryptedAccessToken,
                expiresAt: expiresAt,
                scope: scope,
              } as LinkedInCredentials,
              updatedAt: new Date(),
            })
            .where(eq(credentialsTable.id, existingAccount.id))
        }
      } else if (state.context === "organization" && dbUser.agencyId) {
        existingAccount = await db.query.credentialsTable.findFirst({
          where: and(
            eq(credentialsTable.agencyId, dbUser.agencyId),
            eq(credentialsTable.client, "linkedin"),
            sql`data->>'linkedinId' = ${profile.id}`,
          ),
        })
      } else {
        existingAccount = await db.query.credentialsTable.findFirst({
          where: and(
            eq(credentialsTable.userId, dbUser.id),
            eq(credentialsTable.client, "linkedin"),
            sql`data->>'linkedinId' = ${profile.id}`,
          ),
        })
      }

      if (existingAccount && !invite) {
        // Handle duplicate - redirect with error (only if not invite flow)
        return NextResponse.redirect(
          new URL(`${defaultReturnUrl}?error=duplicate_account`, req.url),
        )
      }

      // Create new credential only if we didn't update an existing one
      if (!newCredentialId) {
        // For organization context, set agencyId instead of userId
        const [newCredential] = await db
          .insert(credentialsTable)
          .values({
            userId: state.context === "organization" || invite ? null : dbUser.id,
            agencyId: state.context === "organization" || invite ? agencyIdToCheck : null,
            client: "linkedin",
            data: {
              client: "linkedin",
              name: profile.localizedFirstName + " " + profile.localizedLastName,
              picture: profile.profilePicture?.displayImage || null,
              email: profile.email,
              linkedinId: profile.id,
              vanityName: profile.vanityName || undefined,
              idToken: refresh_token,
              refreshToken: refresh_token,
              refreshTokenExpiresAt: refreshTokenExpiresAt,
              accessToken: encryptedAccessToken,
              expiresAt: expiresAt,
              scope: scope,
            },
          })
          .returning({ id: credentialsTable.id })

        newCredentialId = newCredential.id

        // Attempt auto-mapping for new credentials (only for user context)
        if (newCredentialId && state.context !== "organization" && !invite) {
          const autoMapResult = await autoMapCredentials(dbUser.id, newCredentialId, "linkedin")
          if (autoMapResult.mapped) {
            autoMappedAgentName = autoMapResult.agentName
          }
        }
      }
    }

    if (invite && newCredentialId) {
      try {
        const agentId = invite.agentId
        if (agentId) {
          await db
            .update(agentsTable)
            .set({
              credentialsId: newCredentialId,
              statusReason: null,
              lastActivity: new Date(),
              isDraft: false,
            })
            .where(eq(agentsTable.id, agentId))
        }

        const { data: currentUser } = await getUserInfo()
        if (currentUser) {
          await acceptAgencyInvite(invite.id, currentUser.id, newCredentialId, agentId || "")
        }
      } catch (error) {
        logger.error("Failed to handle invite acceptance", {
          endpoint: "/api/linkedin/callback",
          method: "GET",
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    // Clear statusReason for all agents using this credential (fixes re-auth flow)
    // and restart any running agents to pick up new tokens
    // This is critical because LinkedIn revokes old tokens when new ones are issued
    const credentialIdToRestart = newCredentialId || state.credentialId
    if (credentialIdToRestart) {
      try {
        // Clear statusReason for all agents using this credential
        await db
          .update(agentsTable)
          .set({
            statusReason: null,
            lastActivity: new Date(),
          })
          .where(eq(agentsTable.credentialsId, credentialIdToRestart))

        // Find running agents to stop them
        const runningAgents = await db
          .select({ id: agentsTable.id, status: agentsTable.status })
          .from(agentsTable)
          .where(
            and(
              eq(agentsTable.credentialsId, credentialIdToRestart),
              eq(agentsTable.status, "running"),
            ),
          )

        if (runningAgents.length > 0) {
          const sigmaUrl = process.env.SIGMA_ENGINE_URL || process.env.NEXT_PUBLIC_GO_API_URL
          if (sigmaUrl) {
            for (const agent of runningAgents) {
              try {
                // First stop the agent so it releases the old token
                await fetch(`${sigmaUrl}/agents/stop/${agent.id}`, {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                })
                console.log("Stopped agent after LinkedIn re-auth to release old token", {
                  agentId: agent.id,
                  credentialId: credentialIdToRestart,
                })
              } catch (restartError) {
                console.error("Failed to stop agent after LinkedIn re-auth", {
                  agentId: agent.id,
                  error:
                    restartError instanceof Error ? restartError.message : String(restartError),
                })
              }
            }
          }
        }
      } catch (error) {
        console.error("Failed to restart agents after LinkedIn re-auth", {
          error: error instanceof Error ? error.message : String(error),
        })
      }
    }

    revalidatePath("/dashboard/settings/platforms")
    if (state.context === "organization") {
      revalidatePath("/dashboard/organization/platforms")
    }

    // Build redirect URL with auto-mapping parameters if applicable
    let settingsRedirectPath = invite
      ? `/invite/${state.inviteToken}/oauth-complete`
      : state.returnUrl || defaultReturnUrl
    if (autoMappedAgentName && !invite) {
      settingsRedirectPath += `?autoMapped=true&agent=${encodeURIComponent(autoMappedAgentName)}`
    }

    return NextResponse.redirect(new URL(settingsRedirectPath, req.url))
  } catch (error) {
    const { data: userData } = await getUserInfo().catch(() => ({ data: null }))
    logger.error("LinkedIn authentication failed", {
      endpoint: "/api/linkedin/callback",
      method: "GET",
      userId: userData?.id || "unknown",
      userEmail: userData?.email || "unknown",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString(),
    })
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 })
  }
}
