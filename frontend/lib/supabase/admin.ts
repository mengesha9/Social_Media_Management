"use server"

import { getPrivateEnv } from "@/utils/getPrivateEnv"
import { createClient } from "@supabase/supabase-js"

// This function can only be used in Server Components and Route Handlers
export async function createAdminClient() {
  const supabaseServiceRole = getPrivateEnv("SUPABASE_SERVICE_ROLE")
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!supabaseServiceRole) {
    console.error("Couldn't create admin client because SUPABASE_SERVICE_ROLE is not set")
    return { supabase: null, error: "SUPABASE_SERVICE_ROLE is not set" }
  }
  if (!supabaseUrl) {
    console.error("Couldn't create admin client because SUPABASE_URL is not set")
    return { supabase: null, error: "SUPABASE_URL is not set" }
  }
  const supabase = createClient(supabaseUrl, supabaseServiceRole, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
  return { supabase, error: null }
}
