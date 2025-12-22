import logger from "@squib/logger"
import {
  generateAuthorizationUrl,
  generateCodeChallenge,
  generateCodeVerifier,
  generateState,
  validateTwitterOAuthConfig,
} from "@squib/twitter-oauth"
import { NextRequest, NextResponse } from "next/server"

// Constants for cookie expiration times
const OAUTH_COOKIE_MAX_AGE = 10 * 60 // 10 minutes in seconds

export async function POST(request: NextRequest) {
  try {
    // Parse request body to get optional credentials ID, return URL, migration flag, forceLogin, context, and inviteToken
    const body = await request.json().catch(() => ({}))
    const { credentialsId, returnUrl, migration, forceLogin, context, inviteToken } = body

    // Generate PKCE parameters
    const codeVerifier = generateCodeVerifier()
    const codeChallenge = generateCodeChallenge(codeVerifier)
    const state = generateState()

    // Validate environment variables and generate authorization URL
    const config = validateTwitterOAuthConfig()

    const shouldForceLogin = forceLogin !== undefined ? forceLogin : !credentialsId

    const authUrl = generateAuthorizationUrl(
      config.clientId,
      config.redirectUri,
      codeChallenge,
      state,
      shouldForceLogin,
    )

    // Create response with temporary cookies to store PKCE parameters
    const response = NextResponse.json({ authUrl })

    // Set secure HTTP-only cookies for PKCE parameters
    response.cookies.set("twitter_oauth_code_verifier", codeVerifier, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: OAUTH_COOKIE_MAX_AGE,
      path: "/",
    })

    response.cookies.set("twitter_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: OAUTH_COOKIE_MAX_AGE,
      path: "/",
    })

    // Store credentials ID and return URL if provided
    if (credentialsId) {
      response.cookies.set("twitter_oauth_credentials_id", credentialsId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    if (returnUrl) {
      response.cookies.set("twitter_oauth_return_url", returnUrl, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    if (migration) {
      response.cookies.set("twitter_oauth_migration", "true", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    // Store context (user or organization) if provided
    if (context === "organization") {
      response.cookies.set("twitter_oauth_context", "organization", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    if (inviteToken) {
      response.cookies.set("twitter_oauth_invite_token", inviteToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    return response
  } catch (error) {
    logger.error("[POST /api/auth/twitter/oauth] OAuth initiation error", { error })
    return NextResponse.json({ error: "Failed to initiate OAuth flow" }, { status: 500 })
  }
}
