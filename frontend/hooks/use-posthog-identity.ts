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
      
      // Start with basic identification immediately
      posthog.identify(userId, {
        email: email,
        created_at: createdAt,
      })
      
      try {
        // Verify we have a valid session before making API calls
        const { data: { session } } = await supabase.auth.getSession()
        if (!session) {
          // No valid session, skip enrichment
          return
        }
        
        // Fetch user plan data for analytics with proper headers
        const response = await fetch('/api/user/get-plan-data', {
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
          },
        })
        
        if (response.ok) {
          const { data: userData } = await response.json()
          
          // Update PostHog with enriched data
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
        } else if (response.status === 401) {
          // Auth issue - don't log as error, this is expected during auth transitions
          console.debug('User not yet authenticated for plan data enrichment')
        } else {
          // Other errors should be logged
          console.error('Failed to fetch user plan data:', response.status, response.statusText)
        }
      } catch (error) {
        // Network or other errors - log but don't break identification
        if (error instanceof Error && !error.message.includes('401')) {
          console.error('Failed to enrich PostHog user data:', error)
        }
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
        // Add a small delay to ensure auth is fully established
        setTimeout(() => {
          identifyUserWithFullData(session.user.id, session.user.email, session.user.created_at)
        }, 500)
      } else if (event === 'SIGNED_OUT') {
        identifiedRef.current = false
        posthog.reset()
      } else if (event === 'TOKEN_REFRESHED' && session?.user) {
        // Only re-identify if we haven't already
        if (!identifiedRef.current) {
          identifyUserWithFullData(session.user.id, session.user.email, session.user.created_at)
        }
      }
    })

    return () => {
      subscription?.unsubscribe()
    }
  }, [])
}