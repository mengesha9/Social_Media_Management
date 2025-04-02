import { createClient } from "@/lib/utils/supabase/server";

/**
 * Safely executes a database operation on the server
 * 
 * @param operation - Async function that performs database operations
 * @param defaultValue - Value to return if operation fails
 * @returns Result of the operation or default value if it fails
 */
export async function safeDbOperation<T>(
  operation: (supabase: Awaited<ReturnType<typeof createClient>>) => Promise<T>,
  defaultValue: T
): Promise<T> {
  try {
    // Check if we're in a server environment to prevent bundling issues
    if (typeof window !== 'undefined') {
      console.warn('safeDbOperation should only be called on the server');
      return defaultValue;
    }
    
    const supabase = await createClient()
    return await operation(supabase)
  } catch (error) {
    console.error("Database operation failed:", error)
    return defaultValue
  }
}

/**
 * Get the currently authenticated user on the server
 * 
 * @returns User object or null if not authenticated
 */
export async function getServerUser() {
  // Check if we're in a server environment to prevent bundling issues
  if (typeof window !== 'undefined') {
    console.warn('getServerUser should only be called on the server');
    return null;
  }
  
  return safeDbOperation(async (supabase) => {
    const { data: { user } } = await supabase.auth.getUser()
    return user
  }, null)
}

/**
 * Get the current session on the server
 * 
 * @returns Session object or null if not authenticated
 */
export async function getServerSession() {
  // Check if we're in a server environment to prevent bundling issues
  if (typeof window !== 'undefined') {
    console.warn('getServerSession should only be called on the server');
    return null;
  }
  
  return safeDbOperation(async (supabase) => {
    const { data: { session } } = await supabase.auth.getSession()
    return session
  }, null)
} 