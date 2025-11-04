import { credentialsTable, db, LinkedInCredentials, eq, and, sql } from "@squib/db"
import { encryptToken } from "@squib/encryption"
import logger from "@squib/logger"
import { getUserInfo } from "@/fetches/user/getUserInfo"
import { autoMapCredentials } from "@/mutations/credentials/autoMapCredentials"
import { NextRequest, NextResponse } from "next/server"
import { revalidatePath } from "next/cache"
import { cookies } from "next/headers" // eslint-disable-line
// don't delete above, its to prevent caching

export async function GET(req: NextRequest) {
  const url = new URL(req.url)
  const code = url.searchParams.get("code")
  const stateParam = url.searchParams.get("state")

  if (!code) {
    return NextResponse.json({ error: "Authorization code not found." }, { status: 400 })
  }

  // Parse state to determine action
  let state = { action: "add" as "add" | "update", credentialId: undefined as string | undefined }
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

    // Get user profile from LinkedIn
    const userProfileResponse = await fetch("https://api.linkedin.com/v2/me", {
      headers: { Authorization: `Bearer ${access_token}` },
    })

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

    const { data: dbUser, error: userError } = await getUserInfo({ withCredentials: true })
    if (userError || !dbUser) {
      return NextResponse.json({ error: "Failed to get user info" }, { status: 500 })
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
      const existingAccount = await db.query.credentialsTable.findFirst({
        where: and(
          eq(credentialsTable.userId, dbUser.id),
          eq(credentialsTable.client, "linkedin"),
          sql`data->>'linkedinId' = ${profile.id}`,
        ),
      })

      if (existingAccount) {
        // Handle duplicate - redirect with error
        return NextResponse.redirect(
          new URL("/dashboard/settings/platforms?error=duplicate_account", req.url),
        )
      }

      // Create new credential
      const [newCredential] = await db.insert(credentialsTable).values({
        userId: dbUser.id,
        client: "linkedin",
        data: {
          client: "linkedin",
          name: profile.localizedFirstName + " " + profile.localizedLastName,
          picture: profile.profilePicture?.displayImage || null,
          email: profile.email,
          linkedinId: profile.id,
          idToken: refresh_token,
          refreshToken: refresh_token,
          refreshTokenExpiresAt: refreshTokenExpiresAt,
          accessToken: encryptedAccessToken,
          expiresAt: expiresAt,
          scope: scope,
        },
      }).returning({ id: credentialsTable.id })

      newCredentialId = newCredential.id

      // Attempt auto-mapping for new credentials
      if (newCredentialId) {
        const autoMapResult = await autoMapCredentials(dbUser.id, newCredentialId, 'linkedin')
        if (autoMapResult.mapped) {
          autoMappedAgentName = autoMapResult.agentName
        }
      }
    }

    revalidatePath("/dashboard/settings/platforms")

    // Build redirect URL with auto-mapping parameters if applicable
    let settingsRedirectPath = "/dashboard/settings/platforms"
    if (autoMappedAgentName) {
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
