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
      const upgradeSuccess = searchParams.get("upgrade_success")
      const createAgentType = searchParams.get("createAgent")

      // Check if we're coming from a successful checkout with an agent to create
      if (trialSuccess === "success" && createAgentType) {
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
              router.replace("/dashboard/agents")
              return
            }

            // Track successful agent creation
            trackAgentCreated(data.id, `New ${createAgentType} Agent`)
            
            // Navigate to the agent setup page immediately
            router.push(`/build-agent/${data.id}/setup`)
          } catch (error) {
            console.error("Failed to create agent after checkout:", error)
            toast({
              title: "Error",
              description: "Failed to create agent. Please try again from the Build new Agent button.",
              variant: "destructive",
            })
            // Remove the query params
            router.replace("/dashboard/agents")
          }
        } else {
          // Invalid agent type, just remove the query params
          router.replace("/dashboard/agents")
        }
      } else if (trialSuccess === "success") {
        // Successful checkout but no agent to create, show success message
        toast({
          title: "Welcome to Squib!",
          description: "Your trial has been activated. You can now create and run agents.",
        })
        // Remove the query params
        router.replace("/dashboard/agents")
      } else if (upgradeSuccess === "true") {
        // Regular upgrade without additional agent
        toast({
          title: "Upgrade Complete!",
          description: "Your plan has been successfully upgraded.",
        })
        // Remove the query params
        router.replace("/dashboard/agents")
      }
    }

    // Execute immediately
    handlePostCheckout()
  }, [searchParams, router])

  // Show loading state while processing
  if (searchParams?.get("trial") === "success" && searchParams?.get("createAgent")) {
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