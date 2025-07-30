import { credentialsTable, db, LinkedInCredentials } from "@squib/db"
import { eq, and, InferSelectModel, sql } from "drizzle-orm"
import { encryptToken } from "@squib/encryption"
import { getUserInfo } from "@/fetches/user/getUserInfo"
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
      console.error("[api/linkedin/callback] Failed to parse state parameter:", e)
    }
  }

  try {
    let redirectUrl = "http://localhost:3001"
    if (process.env.NEXT_PUBLIC_APP_URL) {
      redirectUrl = process.env.NEXT_PUBLIC_APP_URL
    } else {
      console.error("NEXT_PUBLIC_APP_URL is not set")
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
      console.error("[api/linkedin/callback] Failed to get token: ", JSON.stringify(errorBody))
      return NextResponse.json(errorBody, { status: 500 })
    }

    const tokens = await tokenResponse.json()
    const { access_token, expires_in, scope, token_type, id_token } = tokens
    const expiresAt = new Date(Date.now() + expires_in * 1000)

    if (!access_token || !scope || !token_type || !expires_in || !id_token) {
      console.error(
        "[api/linkedin/callback] Missing required tokens from LinkedIn API, we are missing: ",
        !access_token ? "access_token" : "",
        !scope ? "scope" : "",
        !token_type ? "token_type" : "",
        !expires_in ? "expires_in" : "",
        !id_token ? "id_token" : "",
      )
      return NextResponse.json(
        { error: "Missing required tokens from LinkedIn API" },
        { status: 500 },
      )
    }

    // Get user profile from LinkedIn
    const userProfileResponse = await fetch("https://api.linkedin.com/v2/userinfo", {
      headers: { Authorization: `Bearer ${access_token}` },
    })
    const profile = await userProfileResponse.json()

    // add this data to the linkedin credentials table for the user

    const { data: dbUser, error: userError } = await getUserInfo({ withCredentials: true })
    if (userError || !dbUser) {
      return NextResponse.json({ error: "Failed to get user info" }, { status: 500 })
    }

    const encryptedAccessToken = encryptToken(access_token)
    if (!encryptedAccessToken) {
      console.error("[api/linkedin/callback] Encryption failed for access token")
      return NextResponse.json({ error: "Encryption failed" }, { status: 500 })
    }

    if (state.action === "update" && state.credentialId) {
      // Update specific credential
      await db
        .update(credentialsTable)
        .set({
          data: {
            client: "linkedin",
            name: profile.name,
            picture: profile.picture,
            email: profile.email,
            linkedinId: profile.sub,
            idToken: id_token,
            accessToken: encryptedAccessToken,
            expiresAt: expiresAt,
            tokenType: token_type,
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
          sql`data->>'linkedinId' = ${profile.sub}`,
        ),
      })

      if (existingAccount) {
        // Handle duplicate - redirect with error
        return NextResponse.redirect(
          new URL("/dashboard/settings/platforms?error=duplicate_account", req.url),
        )
      }

      // Create new credential
      await db.insert(credentialsTable).values({
        userId: dbUser.id,
        client: "linkedin",
        data: {
          client: "linkedin",
          name: profile.name,
          picture: profile.picture,
          email: profile.email,
          linkedinId: profile.sub,
          idToken: id_token,
          accessToken: encryptedAccessToken,
          expiresAt: expiresAt,
          tokenType: token_type,
          scope: scope,
        },
      })
    }

    revalidatePath("/dashboard/settings/platforms")
    return NextResponse.redirect(new URL("/dashboard/settings/platforms", req.url))
  } catch (error) {
    console.error("Authentication failed:", error)
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 })
  }
}
