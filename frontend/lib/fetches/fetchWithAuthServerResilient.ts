import "server-only"
import { createClient } from "@/lib/supabase/server"

interface RetryOptions {
  maxRetries?: number
  baseDelay?: number
  maxDelay?: number
  retryCondition?: (error: Error, response?: Response) => boolean
}

const defaultRetryOptions: Required<RetryOptions> = {
  maxRetries: 3,
  baseDelay: 1000, // 1 second
  maxDelay: 10000, // 10 seconds
  retryCondition: (error: Error, response?: Response) => {
    // Retry on network errors or 5xx server errors
    if (!response) return true // Network error
    return response.status >= 500 && response.status < 600
  }
}

/**
 * Enhanced fetchWithAuthServer with retry logic and exponential backoff
 */
export const fetchWithAuthServerResilient = async (
  input: RequestInfo | URL, 
  init?: RequestInit,
  retryOptions?: RetryOptions
): Promise<Response> => {
  const options = { ...defaultRetryOptions, ...retryOptions }
  
  for (let attempt = 1; attempt <= options.maxRetries + 1; attempt++) {
    try {
      const response = await fetchWithAuthServerAttempt(input, init)
      
      // Check if response indicates success or non-retryable error
      if (response.ok || !options.retryCondition(new Error('HTTP Error'), response)) {
        return response
      }
      
      // If this was the last attempt, return the response (don't throw)
      if (attempt === options.maxRetries + 1) {
        return response
      }
      
      // Wait before retrying
      const delay = Math.min(
        options.baseDelay * Math.pow(2, attempt - 1), // Exponential backoff
        options.maxDelay
      )
      
      console.warn(`Request failed (attempt ${attempt}/${options.maxRetries + 1}), retrying in ${delay}ms...`, {
        url: input.toString(),
        status: response.status,
        statusText: response.statusText
      })
      
      await sleep(delay)
      
    } catch (error) {
      // Network error or other exception
      if (attempt === options.maxRetries + 1) {
        throw error
      }
      
      if (!options.retryCondition(error as Error)) {
        throw error
      }
      
      const delay = Math.min(
        options.baseDelay * Math.pow(2, attempt - 1),
        options.maxDelay
      )
      
      console.warn(`Request failed with error (attempt ${attempt}/${options.maxRetries + 1}), retrying in ${delay}ms...`, {
        url: input.toString(),
        error: (error as Error).message
      })
      
      await sleep(delay)
    }
  }
  
  // This should never be reached, but TypeScript needs it
  throw new Error('Unexpected end of retry loop')
}

/**
 * Single attempt at the authenticated fetch
 */
async function fetchWithAuthServerAttempt(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const supabase = await createClient()
  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session) {
    throw new Error("User not logged in")
  }

  if (!session.access_token) {
    throw new Error("No active session")
  }

  const apiBaseUrl = process.env.NEXT_PUBLIC_GO_API_URL

  // Determine if the request is going to our API
  const isApiRequest = input.toString().startsWith(apiBaseUrl!)

  if (!isApiRequest) {
    return fetch(input, init)
  }

  const headers = new Headers(init?.headers || {})
  headers.set("Authorization", `Bearer ${session.access_token}`)
  
  // Add request timeout
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 30000) // 30 second timeout
  
  try {
    const response = await fetch(input, {
      ...init,
      headers,
      signal: controller.signal,
    })
    
    clearTimeout(timeoutId)
    return response
  } catch (error) {
    clearTimeout(timeoutId)
    throw error
  }
}

/**
 * Sleep utility for delays
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * Legacy fetchWithAuthServer for backward compatibility
 * Now uses resilient version with minimal retries
 */
export const fetchWithAuthServer = async (input: RequestInfo | URL, init?: RequestInit) => {
  return fetchWithAuthServerResilient(input, init, { maxRetries: 1 })
}