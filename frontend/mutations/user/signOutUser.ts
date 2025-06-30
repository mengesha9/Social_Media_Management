"use server"

import { createClient as createServerClient } from "@/lib/supabase/server"

export async function signOutUser() {
  try {
    // Use the server client for more reliable sign out
    const supabase = await createServerClient()
    
    // Sign out the user
    await supabase.auth.signOut()
    
    return { success: true, error: null }
  } catch (error) {
    console.error("Error signing out:", error)
    return { 
      success: false, 
      error: error instanceof Error ? error.message : "Failed to sign out"
    }
  }
}