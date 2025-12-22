import logger from "@squib/logger"
import { generateAuthorizationUrl, REQUIRED_SCOPES } from "@squib/reddit-oauth"
import crypto from "crypto"
import { headers } from "next/headers"
import { NextRequest, NextResponse } from "next/server"

// Constants for cookie expiration times
const OAUTH_COOKIE_MAX_AGE = 10 * 60 // 10 minutes in seconds

export async function POST(request: NextRequest) {
  try {
    // Parse request body to get optional credentials ID, return URL, migration flag, context, and inviteToken
    const body = await request.json().catch(() => ({}))
    const { credentialsId, returnUrl, migration, context, inviteToken } = body

    // Validate environment variables
    const clientId = process.env.REDDIT_CLIENT_ID
    // Prefer env; otherwise, infer from current host to avoid hardcoding
    const hdrs = await headers()
    const host = hdrs.get("x-forwarded-host") || hdrs.get("host") || "localhost:3001"
    const proto =
      hdrs.get("x-forwarded-proto") || (process.env.NODE_ENV === "production" ? "https" : "http")
    const inferred = `${proto}://${host}/api/reddit/callback`
    const redirectUri = process.env.REDDIT_REDIRECT_URI || inferred

    if (!clientId) {
      logger.error("[POST /api/auth/reddit/oauth] Missing client id", {
        area: "reddit",
        event: "oauth_begin_missing_client_id",
      })
      return NextResponse.json({ error: "OAuth misconfigured" }, { status: 500 })
    }

    // Generate state for CSRF protection
    const state = crypto.randomBytes(32).toString("base64url")

    // Generate authorization URL
    const authUrl = generateAuthorizationUrl(clientId, redirectUri, state)

    // Create response with temporary cookies to store OAuth parameters
    const response = NextResponse.json({ authUrl })

    // Set secure HTTP-only cookies for OAuth parameters
    response.cookies.set("reddit_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: OAUTH_COOKIE_MAX_AGE,
      path: "/",
    })

    // Store credentials ID and return URL if provided
    if (credentialsId) {
      response.cookies.set("reddit_oauth_credentials_id", credentialsId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    if (returnUrl) {
      response.cookies.set("reddit_oauth_return_url", returnUrl, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    if (migration) {
      response.cookies.set("reddit_oauth_migration", "true", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    // Store context (user or organization) if provided
    if (context === "organization") {
      response.cookies.set("reddit_oauth_context", "organization", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    if (inviteToken) {
      response.cookies.set("reddit_oauth_invite_token", inviteToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: "/",
      })
    }

    logger.info("[POST /api/auth/reddit/oauth] OAuth flow initiated", {
      area: "reddit",
      event: "oauth_begin",
      scopes: REQUIRED_SCOPES,
      hasCredentialsId: !!credentialsId,
      hasMigration: !!migration,
      redirectUri,
    })

    return response
  } catch (error) {
    logger.error("[POST /api/auth/reddit/oauth] OAuth initiation error", {
      area: "reddit",
      event: "oauth_begin_error",
      reason: error instanceof Error ? error.message : String(error),
    })
    return NextResponse.json({ error: "Failed to initiate OAuth flow" }, { status: 500 })
  }
}
