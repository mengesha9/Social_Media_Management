"use client"

import { errorReporter } from "@/lib/error-reporting"
import { useEffect } from "react"

type SentryUser = {
  id: string
  email?: string
  username?: string
}

interface SentryUserProviderProps {
  user: SentryUser | null
  children: React.ReactNode
}

export default function SentryUserProvider({ user, children }: SentryUserProviderProps) {
  useEffect(() => {
    if (user?.id) {
      // Set user context in Sentry
      errorReporter.setUserContext({
        id: user.id,
        email: user.email,
        username: user.username,
      })
    } else {
      // Clear user context when no user is present
      errorReporter.clearUserContext()
    }
  }, [user])

  return <>{children}</>
}
