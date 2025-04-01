/**
 * API utilities for Squib
 */

// Configuration for API logging
export const API_CONFIG = {
  enableLogging: process.env.NODE_ENV === "development",
  logLevel: process.env.NODE_ENV === "development" ? "debug" : "error",
}

// Get the appropriate API base URL based on the environment
export const getApiBaseUrl = (): string => {
  // Use environment variables to determine the base URL
  if (process.env.NEXT_PUBLIC_BACKEND_API_URL) {
    const baseUrl = process.env.NEXT_PUBLIC_BACKEND_API_URL.trim()

    if (API_CONFIG.enableLogging) {
      console.info(`[API] Using backend API: ${baseUrl}`)
    }

    return baseUrl
  }

  // Production fallback
  if (process.env.NODE_ENV === "production") {
    return "https://api.heysquib.com"
  }

  // Development fallback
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
  params?: unknown,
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
    Accept: "application/json",
  }

  if (userId) {
    headers["X-User-ID"] = userId
  }

  // Remove CORS headers from client requests - these should be handled by the server
  return headers
}

// Helper function to get fetch options
export const getFetchOptions = (
  method: string,
  headers: Record<string, string>,
  body?: unknown
): RequestInit => {
  return {
    method,
    headers,
    credentials: "include", // Include credentials for cross-origin requests
    mode: "cors", // Enable CORS
    body: body ? JSON.stringify(body) : undefined,
  }
}

// Helper function to handle API errors
export const handleApiError = (error: unknown, context: string): Error => {
  console.error(`Error in ${context}:`, error)

  if (error instanceof Error) {
    // Add more context to the error
    error.message = `[${context}] ${error.message}`
    return error
  }

  return new Error(`[${context}] Unknown error: ${String(error)}`)
}

// Helper function to parse API responses
export async function parseApiResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let errorMessage = `API error (${response.status})`
    try {
      const errorData = await response.json()
      errorMessage += `: ${JSON.stringify(errorData)}`
    } catch {
      const errorText = await response.text()
      errorMessage += `: ${errorText}`
    }
    throw new Error(errorMessage)
  }

  // Handle empty responses
  const text = await response.text()
  if (!text || text.trim() === "") {
    return { success: true } as unknown as T
  }

  // Try to parse as JSON
  try {
    return JSON.parse(text) as T
  } catch {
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

// Retry mechanism for failed requests
export const retryRequest = async <T>(
  requestFn: () => Promise<T>,
  maxRetries = 3,
  delay = 1000
): Promise<T> => {
  let lastError: Error | undefined

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await requestFn()
    } catch (error) {
      lastError = error as Error
      if (i < maxRetries - 1) {
        await new Promise((resolve) => setTimeout(resolve, delay * (i + 1)))
      }
    }
  }

  throw lastError || new Error("Request failed after retries")
}
