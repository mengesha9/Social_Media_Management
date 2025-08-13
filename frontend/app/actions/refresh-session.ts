"use server"

import { createClient } from "@/lib/supabase/server"

export async function refreshSession() {
  const supabase = await createClient()
  
  const { data: { session }, error } = await supabase.auth.refreshSession()
  
  if (error) {
    return { success: false, error: error.message }
  }
  
  return { success: true, session }
}