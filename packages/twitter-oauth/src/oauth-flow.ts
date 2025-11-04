import { TokenResponse, tokenResponseSchema, REQUIRED_SCOPES, UserInfo, userInfoSchema } from './types.js'

// Security utility to sanitize error responses from Twitter API
function sanitizeErrorResponse(error: any): string {
  // Known safe error messages to show to users
  const safeMappings: Record<string, string> = {
    'invalid_request': 'Invalid OAuth request parameters',
    'invalid_client': 'Invalid OAuth client configuration',
    'invalid_grant': 'Invalid or expired authorization code',
    'unsupported_grant_type': 'Unsupported OAuth grant type',
    'invalid_scope': 'Invalid OAuth scope requested',
    'unauthorized': 'OAuth authentication failed',
    'access_denied': 'Authorization was denied',
    'temporarily_unavailable': 'Twitter API is temporarily unavailable'
  }

  // Extract error code safely
  const errorCode = typeof error === 'object' && error ? error.error : null
  
  // Return safe mapped message or generic fallback
  if (errorCode && safeMappings[errorCode]) {
    return safeMappings[errorCode]
  }
  
  return 'OAuth authentication failed'
}

export function generateAuthorizationUrl(
  clientId: string,
  redirectUri: string,
  codeChallenge: string,
  state: string,
  forceLogin?: boolean
): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: REQUIRED_SCOPES,
    state: state,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256'
  })
  
  // Add prompt=login to force re-authentication
  // This is a workaround since Twitter OAuth2 doesn't support prompt=select_account
  if (forceLogin) {
    params.append('prompt', 'login')
  }
  
  return `https://twitter.com/i/oauth2/authorize?${params.toString()}`
}

export async function exchangeCodeForTokens(
  clientId: string,
  clientSecret: string,
  redirectUri: string,
  authorizationCode: string,
  codeVerifier: string
): Promise<TokenResponse> {
  const response = await fetch('https://api.twitter.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
    },
    body: new URLSearchParams({
      code: authorizationCode,
      grant_type: 'authorization_code',
      client_id: clientId,
      redirect_uri: redirectUri,
      code_verifier: codeVerifier
    })
  })
  
  const data = await response.json()
  
  if (!response.ok) {
    // Log detailed error for debugging (server-side only)
    console.error('Token exchange failed:', {
      status: response.status,
      error: data.error,
      error_description: data.error_description
    })
    
    // Throw sanitized error for client consumption
    throw new Error(sanitizeErrorResponse(data))
  }
  
  return tokenResponseSchema.parse(data)
}

export async function refreshAccessToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<TokenResponse> {
  const response = await fetch('https://api.twitter.com/2/oauth2/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
    },
    body: new URLSearchParams({
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
      client_id: clientId
    })
  })
  
  const data = await response.json()
  
  if (!response.ok) {
    // Log detailed error for debugging (server-side only)
    console.error('Token refresh failed:', {
      status: response.status,
      error: data.error,
      error_description: data.error_description
    })
    
    // Throw sanitized error for client consumption
    throw new Error(sanitizeErrorResponse(data))
  }
  
  return tokenResponseSchema.parse(data)
}

export async function getUserInfo(accessToken: string): Promise<UserInfo> {
  const response = await fetch('https://api.twitter.com/2/users/me?user.fields=username,name,profile_image_url', {
    headers: {
      'Authorization': `Bearer ${accessToken}`
    }
  })
  
  const data = await response.json()
  
  if (!response.ok) {
    // Log detailed error for debugging (server-side only)
    console.error('User info fetch failed:', {
      status: response.status,
      data: data
    })
    
    // Throw sanitized error for client consumption
    throw new Error('Failed to fetch user information from Twitter')
  }
  
  return userInfoSchema.parse(data)
}