/**
 * API utilities for Squib
 */

// Configuration for API logging
export const API_CONFIG = {
  enableLogging: true, // Set to false in production
  logLevel: "info", // 'debug', 'info', 'warn', 'error'
}

// Get the appropriate API base URL based on the environment
export const getApiBaseUrl = (): string => {
  // Use environment variables to determine the base URL
  if (process.env.NEXT_PUBLIC_BACKEND_API_URL) {
    const baseUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL

    if (API_CONFIG.enableLogging) {
      console.info(`[API] Using backend API: ${baseUrl}`)
    }

    return baseUrl
  }

  // Fallback to localhost for development
  const defaultUrl = "http://localhost:8080"

  if (API_CONFIG.enableLogging) {
    console.info(`[API] Using default backend API: ${defaultUrl}`)
  }

  return defaultUrl
}

// Logger function for API calls
export const logApiCall = (
  method: string,
  endpoint: string,
  params?: any,
  level: "debug" | "info" | "warn" | "error" = "info"
): void => {
  if (!API_CONFIG.enableLogging) return

  // Skip logging if the current log level is higher than requested
  const logLevels = { debug: 0, info: 1, warn: 2, error: 3 }
  const configLogLevel = API_CONFIG.logLevel as keyof typeof logLevels
  if (logLevels[level] < logLevels[configLogLevel]) return

  const baseUrl = getApiBaseUrl()
  const fullUrl = endpoint.startsWith("http")
    ? endpoint
    : `${baseUrl}${endpoint}`

  const message = `[API] ${method} ${fullUrl}`
  const paramsMessage = params
    ? `\nParams: ${JSON.stringify(params, null, 2)}`
    : ""

  switch (level) {
    case "debug":
      console.debug(message + paramsMessage)
      break
    case "info":
      console.info(message + paramsMessage)
      break
    case "warn":
      console.warn(message + paramsMessage)
      break
    case "error":
      console.error(message + paramsMessage)
      break
  }
}

// Common headers for API requests
export const getCommonHeaders = (userId?: string): Record<string, string> => {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  }

  if (userId) {
    headers["X-User-ID"] = userId
  }

  return headers
}

// Helper function to handle API errors
export const handleApiError = (error: unknown, context: string): Error => {
  console.error(`Error in ${context}:`, error)

  if (error instanceof Error) {
    return error
  }

  return new Error(`Unknown error in ${context}: ${String(error)}`)
}

// Helper function to parse API responses
export async function parseApiResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`API error (${response.status}): ${errorText}`)
  }

  // Handle empty responses
  const text = await response.text()
  if (!text || text.trim() === "") {
    return { success: true } as unknown as T
  }

  // Try to parse as JSON
  try {
    return JSON.parse(text) as T
  } catch (e) {
    // If it's a UUID (simple regex check)
    if (
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        text
      )
    ) {
      return { success: true, agentId: text } as unknown as T
    }

    return { success: true, data: text } as unknown as T
  }
}
