'use client'

import { useEffect } from 'react'
import posthog from 'posthog-js'
import { createClient } from '@/lib/supabase/client'

export function usePostHogIdentity() {
  useEffect(() => {
    const supabase = createClient()
    
    // Function to enrich user data with additional properties
    const identifyUserWithFullData = async (userId: string, email: string | undefined, createdAt: string) => {
      try {
        // Fetch user data via API instead of server function
        const response = await fetch('/api/user/get-plan-update-data')
        if (response.ok) {
          const userData = await response.json()
          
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
            // Additional metadata we can get from the response
            stripe_customer_id: userData.stripeCustomerId,
            subscription_status: userData.subscriptionStatus,
          })
        } else {
          // Fallback to basic identification
          posthog.identify(userId, {
            email: email,
            created_at: createdAt,
          })
        }
      } catch (error) {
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
        identifyUserWithFullData(session.user.id, session.user.email, session.user.created_at)
      } else if (event === 'SIGNED_OUT') {
        posthog.reset()
      }
    })

    return () => {
      subscription?.unsubscribe()
    }
  }, [])
}