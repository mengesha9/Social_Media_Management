import { createClient as createSupabaseClient } from "@supabase/supabase-js"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string
const supabaseServiceRole = process.env.SUPABASE_SERVICE_ROLE as string

if (!supabaseUrl || !supabaseServiceRole) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE must be set"
  )
}

export default function createClient() {
  const supabase = createSupabaseClient(supabaseUrl, supabaseServiceRole)
  return supabase
}
