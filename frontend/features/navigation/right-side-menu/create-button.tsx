"use client"
import LinkedinIcon from "@/components/interface/brand-icons/linkedin-icon"
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import RedditIcon from "@/components/interface/brand-icons/reddit-icon"
import { Button } from "@/components/ui/button"
import createNewAgent from "@/mutations/agent/createNewAgent"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"
import React, { useState } from "react"
import { Loader2 } from "lucide-react"
import { trackAgentCreated, trackError } from "@/lib/posthog-events"
import { trackTrialBehavior } from "@/lib/posthog-product-events"

export default function CreateButton({
  client,
  userPlan,
}: {
  client: "twitter" | "linkedin" | "reddit"
  userPlan?: string
}) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const handleClick = async () => {
    // Check if user needs to checkout first (free plan or no plan)
    if (!userPlan || userPlan === "free") {
      trackTrialBehavior("trial_limit_reached", {
        client,
        from: "build_dropdown",
      })
      // Store the intended agent type in sessionStorage for redirect after checkout
      sessionStorage.setItem("pendingAgentType", client)
      router.push("/dashboard/agents/checkout")
      return
    }

    setIsLoading(true)
    try {
      const { data, error } = await createNewAgent(client, "engagement_only")
      if (error || !data) {
        trackError("agent_creation_failed", error?.message || "Failed to create agent", {
          client,
        })
        toast({
          title: "Error",
          description: "Failed to create agent",
          variant: "destructive",
        })
        return
      }
      // Track successful agent creation
      trackAgentCreated(data.id, `New ${client} Agent`)
      router.push(`/build-agent/${data.id}/setup`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button
      onClick={handleClick}
      variant="outline"
      className="relative flex h-auto flex-col items-center justify-center gap-3 p-4 text-center transition-shadow hover:shadow-md"
      disabled={isLoading}
    >
      <div className={`flex items-center justify-center ${isLoading ? "opacity-50" : ""}`}>
        {client === "linkedin" ? (
          <LinkedinIcon className="h-20 w-20" />
        ) : client === "reddit" ? (
          <RedditIcon className="h-20 w-20" />
        ) : (
          <TwitterIcon className="h-20 w-20" />
        )}
      </div>
      <span className={`text-sm font-medium ${isLoading ? "opacity-50" : ""}`}>
        {client === "linkedin" ? "LinkedIn" : client === "reddit" ? "Reddit" : "Twitter"}
      </span>
      {isLoading && <Loader2 className="absolute h-12 w-8 animate-spin" />}
    </Button>
  )
}
