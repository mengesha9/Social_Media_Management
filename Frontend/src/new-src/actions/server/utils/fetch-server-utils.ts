"use server"

import { createClient } from "@/lib/utils/supabase/server"

export async function fetchWithAuthServer(
  url: string,
  options: RequestInit = {},
  timeoutMs: number = 30000 // Default 30 second timeout
): Promise<Response> {
  const controller = new AbortController()
  const { signal } = controller

  // Create a timeout that will abort the request if it takes too long
  const timeoutId = setTimeout(() => {
    controller.abort()
  }, timeoutMs)

  try {
    const supabase = await createClient()
    const { data: { session } } = await supabase.auth.getSession()

    if (!session?.access_token) {
      throw new Error("No active session")
    }

    const headers = {
      ...options.headers,
      Authorization: `Bearer ${session.access_token}`,
    }

    const response = await fetch(url, {
      ...options,
      headers,
      signal: options.signal || signal,
    })

    if (response.status === 401) {
      // Token might be expired, try to refresh the session
      const { data: { session: refreshedSession } } = await supabase.auth.refreshSession()
      if (!refreshedSession?.access_token) {
        throw new Error("Failed to refresh session")
      }

      // Retry the request with the new token
      const retryHeaders = {
        ...options.headers,
        Authorization: `Bearer ${refreshedSession.access_token}`,
      }

      return fetch(url, {
        ...options,
        headers: retryHeaders,
        signal: options.signal || signal,
      })
    }

    return response
  } finally {
    clearTimeout(timeoutId)
  }
}
