import { createClient } from "@supabase/supabase-js"

export const getSupabase = () => {
  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error("SUPABASE_URL or SUPABASE_SERVICE_ROLE is not set")
  }
  return createClient(supabaseUrl, supabaseServiceRoleKey)
}
