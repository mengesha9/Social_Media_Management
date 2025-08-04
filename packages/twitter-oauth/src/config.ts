export interface TwitterOAuthConfig {
  clientId: string
  clientSecret: string
  redirectUri: string
}

export function validateTwitterOAuthConfig(): TwitterOAuthConfig {
  const clientId = process.env.TWITTER_CLIENT_ID
  const clientSecret = process.env.TWITTER_CLIENT_SECRET
  const redirectUri = process.env.TWITTER_REDIRECT_URI

  const missing: string[] = []
  
  if (!clientId) missing.push('TWITTER_CLIENT_ID')
  if (!clientSecret) missing.push('TWITTER_CLIENT_SECRET')
  if (!redirectUri) missing.push('TWITTER_REDIRECT_URI')

  if (missing.length > 0) {
    throw new Error(`Missing required Twitter OAuth environment variables: ${missing.join(', ')}`)
  }

  // Validate redirect URI format
  try {
    new URL(redirectUri!)
  } catch {
    throw new Error('TWITTER_REDIRECT_URI must be a valid URL')
  }

  return {
    clientId: clientId!,
    clientSecret: clientSecret!,
    redirectUri: redirectUri!
  }
}