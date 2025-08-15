import { NextRequest, NextResponse } from 'next/server'
import { 
  generateAuthorizationUrl,
  REQUIRED_SCOPES
} from '@squib/reddit-oauth'
import logger from '@squib/logger'
import crypto from 'crypto'

// Constants for cookie expiration times
const OAUTH_COOKIE_MAX_AGE = 10 * 60 // 10 minutes in seconds

export async function POST(request: NextRequest) {
  try {
    // Parse request body to get optional credentials ID, return URL, migration flag
    const body = await request.json().catch(() => ({}))
    const { credentialsId, returnUrl, migration } = body

    // Validate environment variables
    const clientId = process.env.REDDIT_CLIENT_ID
    const redirectUri = process.env.REDDIT_REDIRECT_URI || 'http://localhost:3001/api/auth/reddit/callback'
    
    if (!clientId) {
      throw new Error('Reddit OAuth configuration missing')
    }

    // Generate state for CSRF protection
    const state = crypto.randomBytes(32).toString('base64url')

    // Generate authorization URL
    const authUrl = generateAuthorizationUrl(
      clientId,
      redirectUri,
      state
    )

    // Create response with temporary cookies to store OAuth parameters
    const response = NextResponse.json({ authUrl })
    
    // Set secure HTTP-only cookies for OAuth parameters
    response.cookies.set('reddit_oauth_state', state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: OAUTH_COOKIE_MAX_AGE,
      path: '/'
    })

    // Store credentials ID and return URL if provided
    if (credentialsId) {
      response.cookies.set('reddit_oauth_credentials_id', credentialsId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: '/'
      })
    }

    if (returnUrl) {
      response.cookies.set('reddit_oauth_return_url', returnUrl, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: '/'
      })
    }

    if (migration) {
      response.cookies.set('reddit_oauth_migration', 'true', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: OAUTH_COOKIE_MAX_AGE,
        path: '/'
      })
    }

    logger.info('[POST /api/auth/reddit/oauth] OAuth flow initiated', {
      scopes: REQUIRED_SCOPES,
      hasCredentialsId: !!credentialsId,
      hasMigration: !!migration
    })

    return response

  } catch (error) {
    logger.error('[POST /api/auth/reddit/oauth] OAuth initiation error', { error })
    return NextResponse.json(
      { error: 'Failed to initiate OAuth flow' },
      { status: 500 }
    )
  }
}