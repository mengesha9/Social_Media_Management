import { Button } from "@/components/ui/button"
import { Bell } from "lucide-react"
import Image from "next/image"
import { useState } from "react"
import { toast } from "@/utils/toast"

interface EmptyStateProps {
  userId: string
  agentId: string
  agentName?: string
  agentClient: "X" | "LinkedIn"
  isAgentRunning?: boolean
}

export default function ActionsEmptyState({
  userId,
  agentId,
  agentName,
  agentClient,
  isAgentRunning = true,
}: EmptyStateProps) {
  const [isNotifying, setIsNotifying] = useState(false)

  const handleNotifyClick = async () => {
    setIsNotifying(true)

    try {
      const response = await fetch("/api/notifications/agent-action", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          userId,
          agentId,
          type: "first_action",
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to set notification")
      }

      toast({
        title: "Notification set!",
        description: "You'll be notified when your agent takes its first action.",
        variant: "success",
      })
    } catch (error) {
      console.error("Error setting notification:", error)
      toast({
        title: "Failed to set notification",
        description: "Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsNotifying(false)
    }
  }

  return (
    <div className="flex flex-col items-center justify-center px-6 py-16">
      {/* Squib Logo */}
      <div className="relative mb-8">
        <div className="absolute inset-0">
          <div className="h-24 w-24 rounded-full bg-gradient-to-r from-purple-500/20 to-purple-600/20 blur-xl" />
        </div>
        <Image
          src="/branding/internal/squib.svg"
          alt="Squib"
          width={80}
          height={80}
          className="relative z-10"
        />
      </div>

      {/* Main Content */}
      <div className="max-w-md space-y-4 text-center">
        {isAgentRunning ? (
          // Agent is running - waiting for actions
          <>
            <h3 className="text-foreground text-2xl font-semibold">No Actions Yet</h3>

            <p className="text-muted-foreground text-base leading-relaxed">
              {agentName ? `${agentName} is` : "Your agent is"} currently on {agentClient},
              discovering relevant content and learning the landscape. This typically takes 3-10
              minutes.
            </p>

            {/* Status Indicator */}
            <div className="flex items-center justify-center gap-2 py-3">
              <div className="flex gap-1">
                <div className="h-2 w-2 animate-pulse rounded-full bg-purple-500" />
                <div className="h-2 w-2 animate-pulse rounded-full bg-purple-500 delay-75" />
                <div className="h-2 w-2 animate-pulse rounded-full bg-purple-500 delay-150" />
              </div>
              <span className="text-muted-foreground text-sm">Agent is active and searching</span>
            </div>

            {/* CTA Button */}
            <div className="pt-4">
              <Button
                onClick={handleNotifyClick}
                disabled={isNotifying}
                size="lg"
                className="gap-2"
              >
                <Bell className="h-4 w-4" />
                {isNotifying ? "Setting up notification..." : "Notify me when ready"}
              </Button>
            </div>

            {/* Additional Info */}
            <div className="border-border/50 border-t pt-6">
              {agentClient === "X" && (
                <p className="text-muted-foreground text-sm">
                  Your agent will automatically start taking actions like following relevant
                  accounts, liking posts, and engaging with content that aligns with your brand.
                </p>
              )}
            </div>
          </>
        ) : (
          // Agent is not running - educational content
          <>
            <h3 className="text-foreground text-2xl font-semibold">Start Your Digital Twin</h3>

            <p className="text-muted-foreground text-base leading-relaxed">
              Launch your ambient agent to start living on your feed. Your digital twin will engage
              with your Twitter community 24/7, building relationships and growing your presence
              while you focus on what matters most.
            </p>

            {/* Feature highlights */}
            <div className="space-y-3 py-4">
              <div className="flex items-start gap-3 text-left">
                <div className="mt-0.5 h-5 w-5 flex-shrink-0 rounded-full bg-purple-500/20" />
                <p className="text-muted-foreground text-sm">
                  <span className="text-foreground font-medium">Smart Engagement:</span> Your agent
                  will like, follow, and interact with relevant accounts in your niche
                </p>
              </div>
              <div className="flex items-start gap-3 text-left">
                <div className="mt-0.5 h-5 w-5 flex-shrink-0 rounded-full bg-purple-500/20" />
                <p className="text-muted-foreground text-sm">
                  <span className="text-foreground font-medium">Always Active:</span> Works 24/7 to
                  maintain your presence and grow your network
                </p>
              </div>
              <div className="flex items-start gap-3 text-left">
                <div className="mt-0.5 h-5 w-5 flex-shrink-0 rounded-full bg-purple-500/20" />
                <p className="text-muted-foreground text-sm">
                  <span className="text-foreground font-medium">Brand Aligned:</span> Every action
                  reflects your unique voice and values
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
