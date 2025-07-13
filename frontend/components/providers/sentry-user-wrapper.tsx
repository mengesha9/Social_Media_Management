import { createClient } from "@/lib/supabase/server"
import SentryUserProvider from "./sentry-user-provider"

interface SentryUserWrapperProps {
  children: React.ReactNode
}

export default async function SentryUserWrapper({ children }: SentryUserWrapperProps) {
  let user = null

  try {
    const supabase = await createClient()
    const { data, error } = await supabase.auth.getUser()

    if (!error && data.user) {
      user = {
        id: data.user.id,
        email: data.user.email,
        username: data.user.user_metadata?.username || data.user.user_metadata?.full_name,
      }
    }
  } catch (error) {
    // Silently handle auth errors - user will be null
    console.warn("Failed to fetch user for Sentry context:", error)
  }

  return (
    <SentryUserProvider user={user}>
      {children}
    </SentryUserProvider>
  )
} 