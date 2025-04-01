"use server"

import { createClient } from "@/lib/utils/supabase/server"

/**
 * Comprehensive server-side fetch utility with authentication, abort control, 
 * automatic retries, and token refresh
 * 
 * @param url The URL to fetch from
 * @param options Request options
 * @param timeoutMs Timeout in milliseconds
 * @param requireAuth Whether authentication is required (defaults to true)
 * @param retryCount Number of retries for failed requests
 * @returns Response object
 */
export async function fetchFromServer(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30000, // Default 30 second timeout
  requireAuth: boolean = true, // Default to requiring auth
  retryCount: number = 1 // Default retry once
): Promise<Response> {
  const controller = new AbortController()
  const { signal } = controller

  // Create a timeout that will abort the request if it takes too long
  const timeoutId = setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  let attempts = 0
  let lastError: Error | null = null

  try {
    // Continue trying until retries are exhausted
    while (attempts <= retryCount) {
      try {
        let headers = { ...options.headers }
        
        // Add authentication if required
        if (requireAuth) {
          const supabase = await createClient()
          const { data: { session } } = await supabase.auth.getSession()

          if (!session?.access_token) {
            throw new Error("No active session")
          }

          headers = {
            ...headers,
            Authorization: `Bearer ${session.access_token}`,
          }
        }

        // Make the request with proper signal handling
        const response = await fetch(url, {
          ...options,
          headers,
          signal: options.signal || signal,
        })

        // Handle 401 Unauthorized - try to refresh token and retry once
        if (response.status === 401 && requireAuth) {
          const supabase = await createClient()
          const { data: { session: refreshedSession } } = await supabase.auth.refreshSession()
          
          if (!refreshedSession?.access_token) {
            throw new Error("Failed to refresh session")
          }

          // Retry with the new token
          return fetch(url, {
            ...options,
            headers: {
              ...options.headers,
              Authorization: `Bearer ${refreshedSession.access_token}`,
            },
            signal: options.signal || signal,
          })
        }

        // For server errors, retry if we have retries left
        if (response.status >= 500 && attempts < retryCount) {
          attempts++
          // Exponential backoff: 500ms, 1000ms, 2000ms, etc.
          await new Promise(r => setTimeout(r, 500 * (2 ** attempts)))
          continue
        }

        return response
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error))
        
        // Don't retry if the request was aborted
        if (lastError.name === 'AbortError') {
          throw lastError
        }
        
        // Retry for network errors if we have retries left
        if (attempts < retryCount) {
          attempts++
          // Exponential backoff: 500ms, 1000ms, 2000ms, etc.
          await new Promise(r => setTimeout(r, 500 * (2 ** attempts)))
          continue
        }
        
        throw lastError
      }
    }
    
    // This should never happen, but TypeScript needs it
    throw lastError || new Error("Maximum retries reached")
  } finally {
    clearTimeout(timeoutId)
  }
}

/**
 * Fetch with authentication for server components
 * @deprecated Use fetchFromServer with requireAuth=true instead
 */
export async function fetchWithAuthServer(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30000
): Promise<Response> {
  return fetchFromServer(url, options, timeoutMs, true, 1)
}

/**
 * Creates a new AbortController with optional timeout
 */
export async function createServerAbortController(timeoutMs?: number) {
  const controller = new AbortController()
  const { signal } = controller

  let timeoutId: NodeJS.Timeout | undefined

  if (timeoutMs) {
    timeoutId = setTimeout(() => {
      controller.abort()
    }, timeoutMs)
  }

  return {
    signal,
    abort: () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
      controller.abort()
    },
    clear: () => {
      if (timeoutId) {
        clearTimeout(timeoutId)
      }
    },
  }
}
