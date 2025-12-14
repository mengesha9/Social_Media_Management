// Logger interface to ensure type safety
type Logger = {
  error: (message: string, ...args: any[]) => void
  warn: (message: string, ...args: any[]) => void
  info: (message: string, ...args: any[]) => void
  debug: (message: string, ...args: any[]) => void
}

// No-op logger for client-side (avoids bundling Node.js dependencies)
const noOpLogger: Logger = {
  error: () => {},
  warn: () => {},
  info: () => {},
  debug: () => {},
}

// Lazy-load logger only on server-side to avoid webpack bundling Node.js dependencies
// Using a pattern that webpack can't statically analyze
let serverLogger: Logger = noOpLogger
const getLogger = (): Logger => {
  // Client-side: return no-op logger
  if (typeof window !== "undefined") {
    return noOpLogger
  }
  // Server-side: lazy-load logger on first use (only if still using no-op)
  if (serverLogger === noOpLogger) {
    try {
      // Use Function constructor to prevent webpack from statically analyzing this require
      // This ensures @squib/logger (which has Node.js deps) is not bundled in client bundle
      const requireFunc = new Function("moduleName", "return require(moduleName)")
      const loggerModule = requireFunc("@squib/logger")
      serverLogger = (loggerModule.default || loggerModule) as Logger
    } catch {
      // Fallback to no-op if logger can't be loaded (already set)
      // serverLogger remains noOpLogger
    }
  }
  return serverLogger
}

// Use EXPRESS_API_URL (server-side) or NEXT_PUBLIC_EXPRESS_API_URL (client-side)
// In production, set NEXT_PUBLIC_EXPRESS_API_URL to the same value as EXPRESS_API_URL
const getExpressApiUrl = (): string => {
  // Server-side: can access EXPRESS_API_URL directly
  if (typeof window === "undefined") {
    return (
      process.env.EXPRESS_API_URL ||
      process.env.NEXT_PUBLIC_EXPRESS_API_URL ||
      "http://localhost:8081"
    )
  }
  // Client-side: must use NEXT_PUBLIC_ prefix
  return process.env.NEXT_PUBLIC_EXPRESS_API_URL || "http://localhost:8081"
}

const getExpressSecret = (): string => {
  // Server-side: can access EXPRESS_SECRET directly
  if (typeof window === "undefined") {
    return process.env.EXPRESS_SECRET || process.env.NEXT_PUBLIC_EXPRESS_SECRET || ""
  }
  // Client-side: must use NEXT_PUBLIC_ prefix
  return process.env.NEXT_PUBLIC_EXPRESS_SECRET || ""
}

const DEFAULT_TIMEOUT = 30000 // 30 seconds

/**
 * Calls express-api with timeout and error handling
 * @param path - API path (e.g., "/calendar/entries")
 * @param init - Fetch options
 * @param timeout - Timeout in milliseconds (default: 30000)
 */
export async function callExpress(
  path: string,
  init?: RequestInit,
  timeout: number = DEFAULT_TIMEOUT,
) {
  const expressApiUrl = getExpressApiUrl()
  const expressSecret = getExpressSecret()

  const url = `${expressApiUrl}${path}`
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeout)

  const headers = new Headers(init?.headers ?? {})

  // Automatically set Content-Type for JSON bodies if not already set
  if (init?.body && typeof init.body === "string" && !headers.has("Content-Type")) {
    try {
      // Try to parse as JSON to verify it's valid JSON
      JSON.parse(init.body)
      headers.set("Content-Type", "application/json")
    } catch {
      // If not valid JSON, don't set Content-Type (let it default)
    }
  }

  // Only set secret if it's configured
  if (expressSecret) {
    headers.set("X-Express-Secret", expressSecret)
  }

  // Add Authorization header if available (for client-side calls)
  if (typeof window !== "undefined") {
    try {
      const { createClient } = await import("@/lib/supabase/client")
      const supabase = createClient()
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession()

      if (sessionError) {
        getLogger().error("Error getting session for express-fetch", {
          error: sessionError,
          path,
        })
      } else if (session?.access_token) {
        headers.set("Authorization", `Bearer ${session.access_token}`)
      } else {
        getLogger().warn(
          "No session token available for express-fetch - request may fail with 401",
          {
            path,
          },
        )
      }
    } catch (error) {
      getLogger().error("Could not get session for express-fetch", {
        error: error instanceof Error ? error.message : String(error),
        path,
      })
    }
  }

  try {
    const response = await fetch(url, {
      ...init,
      headers,
      cache: "no-store",
      signal: controller.signal,
    })

    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)

    // Log the error for debugging
    getLogger().error("callExpress failed", {
      url,
      method: init?.method || "GET",
      error: error instanceof Error ? error.message : String(error),
      errorName: error instanceof Error ? error.name : "Unknown",
      timestamp: new Date().toISOString(),
    })

    // Re-throw so callers can handle it
    throw error
  }
}

/**
 * Typed wrapper for express API calls that parses JSON response
 */
export async function expressFetch<T>(
  path: string,
  init?: RequestInit,
): Promise<{ data: T | null; error: string | null }> {
  try {
    const response = await callExpress(path, init)

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: "Unknown error" }))

      // Log error details
      getLogger().error(`Express API error [${response.status}]`, {
        path,
        status: response.status,
        error: errorData,
      })

      // Handle 401 Unauthorized specifically
      if (response.status === 401) {
        return {
          data: null,
          error: "Unauthorized. Please log in again.",
        }
      }

      return {
        data: null,
        error: errorData.error || errorData.message || `HTTP ${response.status}`,
      }
    }

    const json = await response.json()

    // Handle Express API response format: { success: true, data: T }
    if (json.success && json.data !== undefined) {
      return { data: json.data, error: null }
    }

    // If success is false, return the error
    if (json.success === false && json.error) {
      return {
        data: null,
        error: json.error,
      }
    }

    // Fallback: return the whole response if not in expected format
    return { data: json as T, error: null }
  } catch (error) {
    // Log network errors
    getLogger().error("Express API network error", {
      path,
      error: error instanceof Error ? error.message : String(error),
    })

    return {
      data: null,
      error:
        error instanceof Error ? error.message : "Network error. Please check your connection.",
    }
  }
}
