'use client'

import { usePostHogIdentity } from '@/hooks/use-posthog-identity'

export default function PostHogProvider({ children }: { children: React.ReactNode }) {
  usePostHogIdentity()
  
  return <>{children}</>
}