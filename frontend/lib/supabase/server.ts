"use server"

import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"

// This function can only be used in Server Components and Route Handlers
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          return cookieStore.get(name)?.value
        },
        set(name, value, options) {
          try {
            cookieStore.set(name, value, options)
          } catch (error) {
            // Silently ignore cookie setting errors in read-only contexts
            // This can happen when auth methods are called outside of Server Actions/Route Handlers
          }
        },
        remove(name, options) {
          try {
            cookieStore.set(name, "", { ...options, maxAge: 0 })
          } catch (error) {
            // Silently ignore cookie removal errors in read-only contexts
          }
        },
      },
    },
  )
}
