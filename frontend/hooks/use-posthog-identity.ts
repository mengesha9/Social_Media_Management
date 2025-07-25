'use client'

import { useEffect, useRef } from 'react'
import posthog from 'posthog-js'
import { createClient } from '@/lib/supabase/client'

export function usePostHogIdentity() {
  const identifiedRef = useRef(false)
  
  useEffect(() => {
    const supabase = createClient()
    
    // Function to enrich user data with additional properties
    const identifyUserWithFullData = async (userId: string, email: string | undefined, createdAt: string) => {
      // Prevent duplicate identification calls
      if (identifiedRef.current) return
      identifiedRef.current = true
      try {
        // Fetch user plan data for analytics
        const response = await fetch('/api/user/get-plan-data')
        if (response.ok) {
          const { data: userData } = await response.json()
          
          posthog.identify(userId, {
            email: email,
            created_at: createdAt,
            // User plan information
            plan: userData.plan,
            billing_interval: userData.billingInterval,
            has_used_trial: userData.hasUsedTrial,
            // Agent limits
            agent_limit: userData.agentLimit,
            concurrent_agent_limit: userData.concurrentAgentLimit,
            stripe_customer_id: userData.stripeCustomerId,
          })
        } else {
          // Fallback to basic identification
          posthog.identify(userId, {
            email: email,
            created_at: createdAt,
          })
        }
      } catch (error) {
        console.error('Failed to enrich PostHog user data:', error)
        // Fallback to basic identification if enrichment fails
        posthog.identify(userId, {
          email: email,
          created_at: createdAt,
        })
      }
    }
    
    // Get the current user
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        identifyUserWithFullData(user.id, user.email, user.created_at)
      } else {
        // Reset PostHog identity when user logs out
        posthog.reset()
      }
    })

    // Listen for auth state changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session?.user) {
        identifiedRef.current = false
        identifyUserWithFullData(session.user.id, session.user.email, session.user.created_at)
      } else if (event === 'SIGNED_OUT') {
        identifiedRef.current = false
        posthog.reset()
      }
    })

    return () => {
      subscription?.unsubscribe()
    }
  }, [])
}