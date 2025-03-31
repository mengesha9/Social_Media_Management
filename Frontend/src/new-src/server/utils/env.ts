"use server"

/**
 * Validates required server-side environment variables
 * @throws Error if any required variables are missing
 */
export async function validateServerEnvVars(): Promise<void> {
  const requiredVars = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'NEXT_PUBLIC_GO_API_URL',
  ]
  
  const missingVars = requiredVars.filter(
    varName => !process.env[varName]
  )
  
  if (missingVars.length > 0) {
    throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`)
  }
}

/**
 * Gets a server-side environment variable
 * @param name The name of the environment variable
 * @param defaultValue Optional default value if the environment variable is not defined
 * @throws Error if the environment variable is not defined and no default value is provided
 */
export async function getServerEnvVar(name: string, defaultValue?: string): Promise<string> {
  const value = process.env[name]
  
  if (!value) {
    if (defaultValue !== undefined) {
      return defaultValue
    }
    throw new Error(`Environment variable ${name} is not defined`)
  }
  
  return value
} 