import { createClient } from "@/lib/utils/supabase/client"

/**
 * Creates an AbortController with timeout functionality for client-side use
 * @param timeoutMs - Timeout in milliseconds
 * @returns AbortController and a cleanup function
 */
export const createClientAbortController = (timeoutMs: number = 30000) => {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs)
  
  return {
    controller,
    signal: controller.signal,
    clear: () => clearTimeout(timeoutId)
  }
}

/**
 * Retrieves the current user ID from the Supabase session
 * @returns User ID string or null if no session
 */
export const getCurrentUserId = async (): Promise<string | null> => {
  try {
    const supabase = createClient()
    const { data } = await supabase.auth.getSession()
    return data.session?.user?.id || null
  } catch (error) {
    console.error("Error getting current user ID:", error)
    return null
  }
}

/**
 * Checks if a user is authenticated
 * @returns Boolean indicating if user is authenticated
 */
export const isAuthenticated = async (): Promise<boolean> => {
  const userId = await getCurrentUserId()
  return userId !== null
} 