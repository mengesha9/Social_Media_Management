"use client"

import { useEffect, useLayoutEffect } from "react"
import { useSearchParams, useRouter } from "next/navigation"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { toast } from "@/utils/toast"
import { trackAgentCreated } from "@/lib/posthog-events"
import AnimatedLogoOutline from "@/components/interface/logo/animated-logo-outline"

export default function PostCheckoutHandler() {
  const searchParams = useSearchParams()
  const router = useRouter()

  // Use useLayoutEffect for faster execution before paint
  useLayoutEffect(() => {
    const handlePostCheckout = async () => {
      if (!searchParams) return
      
      const trialSuccess = searchParams.get("trial")
      const checkoutSuccess = searchParams.get("checkout")
      const createAgentType = searchParams.get("createAgent")

      // Check if we're coming from a successful checkout with an agent to create
      if ((trialSuccess === "success" || checkoutSuccess === "success") && createAgentType) {
        if (createAgentType === "twitter" || createAgentType === "linkedin") {
          // Don't show toast initially to avoid delay
          try {
            // Create the agent
            const { data, error } = await createNewAgent(createAgentType)
            
            if (error || !data) {
              toast({
                title: "Error",
                description: "Failed to create agent. Please try again from the Build new Agent button.",
                variant: "destructive",
              })
              // Remove the query params
              router.replace("/dashboard/overview")
              return
            }

            // Track successful agent creation
            trackAgentCreated(data.id, `New ${createAgentType} Agent`)
            
            // Small delay to ensure agent is fully created in database
            await new Promise(resolve => setTimeout(resolve, 500))
            
            // Use window.location for a full page navigation to avoid chunk loading issues
            // This ensures the page loads properly with all its dependencies
            window.location.href = `/build-agent/${data.id}/setup`
          } catch (error) {
            console.error("Failed to create agent after checkout:", error)
            toast({
              title: "Error",
              description: "Failed to create agent. Please try again from the Build new Agent button.",
              variant: "destructive",
            })
            // Remove the query params
            router.replace("/dashboard/overview")
          }
        } else {
          // Invalid agent type, just remove the query params
          router.replace("/dashboard/overview")
        }
      } else if (trialSuccess === "success" || checkoutSuccess === "success") {
        // Successful checkout but no agent to create, show success message
        toast({
          title: "Welcome to Squib!",
          description: checkoutSuccess === "success" 
            ? "Your subscription is now active. You can create and run agents."
            : "Your trial has been activated. You can now create and run agents.",
        })
        // Remove the query params
        router.replace("/dashboard/overview")
      }
    }

    // Execute immediately
    handlePostCheckout()
  }, [searchParams, router])

  // Show loading state while processing
  if ((searchParams?.get("trial") === "success" || searchParams?.get("checkout") === "success") && searchParams?.get("createAgent")) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
        <div className="flex flex-col items-center gap-4">
          <AnimatedLogoOutline className="h-20 w-20" strokeWidth="8px" />
          <p className="text-sm text-muted-foreground">Creating your agent...</p>
        </div>
      </div>
    )
  }

  return null
}