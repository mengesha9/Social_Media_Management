'use client'

import { usePostHogIdentity } from '@/hooks/use-posthog-identity'

export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  // PostHog is initialized in instrumentation-client.ts
  // This provider just handles user identity
  usePostHogIdentity()
  
  return <>{children}</>
}