"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { AlertCircle, Info, Loader2, Minus, Plus, Users } from "lucide-react"
import { useState } from "react"

interface AdditionalAgentsSettingsCardProps {
  user: UserInfo
  onUpdate?: () => void
}

export function AdditionalAgentsSettingsCard({
  user,
  onUpdate,
}: AdditionalAgentsSettingsCardProps) {
  // Show for Pro users and Pro trial users (Pro trial has agentLimit of 10)
  const isProOrProTrial = user.plan === "pro" || (user.plan === "trial" && user.agentLimit === 10)

  const initialAgents = user.concurrentAgentLimit || 1
  const [targetAgents, setTargetAgents] = useState(initialAgents)
  const [isLoading, setIsLoading] = useState(false)

  if (!isProOrProTrial) {
    return null
  }

  // Calculate active additional agent subscriptions
  // Pro plan comes with 1 agent, so additional agents = current - 1
  const activeSubscriptions = Math.max(0, initialAgents - 1)

  const handleUpdateAgents = async () => {
    const difference = targetAgents - initialAgents

    if (difference === 0) {
      return
    }

    try {
      setIsLoading(true)
      console.log(
        "Updating agents, difference:",
        difference,
        "target:",
        targetAgents,
        "initial:",
        initialAgents,
      )

      if (difference > 0) {
        // Adding agents - create Stripe checkout
        const quantity = difference
        console.log("Adding agents, quantity:", quantity)

        // Show loading toast
        toast({
          title: "Creating checkout session...",
          description: "Please wait while we prepare your checkout",
        })

        // Create checkout session for additional agents
        const response = await fetch("/api/stripe/additional-agents-checkout", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantity,
          }),
        })

        console.log("Response status:", response.status)

        if (!response.ok) {
          const error = await response.json()
          console.error("API error:", error)
          throw new Error(error.error || "Failed to create checkout session")
        }

        const data = await response.json()
        console.log("Checkout data:", data)

        if (data.checkoutUrl) {
          console.log("Redirecting to:", data.checkoutUrl)
          window.location.href = data.checkoutUrl
        } else {
          throw new Error("No checkout URL received")
        }
      } else {
        // Removing agents - cancel subscriptions
        const quantityToRemove = Math.abs(difference)

        const response = await fetch("/api/stripe/cancel-additional-agents", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantity: quantityToRemove,
          }),
        })

        if (!response.ok) {
          const error = await response.json()
          throw new Error(error.error || "Failed to cancel agents")
        }

        toast({
          title: "Agents removed successfully",
          description: `${quantityToRemove} agent${quantityToRemove > 1 ? "s" : ""} will be removed at the end of your billing period.`,
        })

        // Trigger parent update
        if (onUpdate) onUpdate()
      }
    } catch (error) {
      toast({
        title: "Operation failed",
        description: error instanceof Error ? error.message : "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  const monthlyPrice = 350 * Math.abs(targetAgents - initialAgents)
  const hasChanges = targetAgents !== initialAgents
  const isAdding = targetAgents > initialAgents
  const maxAgents = 10 // Pro plan max

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Concurrent Agents
            </CardTitle>
            <CardDescription>Manage how many agents can run simultaneously</CardDescription>
          </div>
          <Badge variant="outline" className="font-mono text-lg">
            {initialAgents} active
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Agent Adjuster */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Adjust concurrent agents</span>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setTargetAgents(Math.max(1, targetAgents - 1))}
                disabled={targetAgents <= 1}
              >
                <Minus className="h-4 w-4" />
              </Button>

              <div className="w-16 text-center">
                <span className="text-2xl font-bold">{targetAgents}</span>
              </div>

              <Button
                variant="outline"
                size="icon"
                onClick={() => setTargetAgents(Math.min(maxAgents, targetAgents + 1))}
                disabled={targetAgents >= maxAgents}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Visual indicator - spacing matched to lead credits */}
        <div className="space-y-2 pb-4">
          <div className="bg-secondary h-2 w-full rounded-full">
            <div
              className="bg-primary h-2 rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, (targetAgents / maxAgents) * 100)}%` }}
            />
          </div>

          <div className="text-muted-foreground flex justify-between text-xs">
            <span>1 agent</span>
            <span>{maxAgents} agents (max)</span>
          </div>
        </div>

        {/* Action Button */}
        <Button
          onClick={handleUpdateAgents}
          disabled={!hasChanges || isLoading}
          className="w-full"
          size="lg"
          variant={hasChanges ? (isAdding ? "primary" : "destructive") : "outline"}
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : hasChanges ? (
            isAdding ? (
              <>
                Add {targetAgents - initialAgents} Agent
                {targetAgents - initialAgents > 1 ? "s" : ""} - ${monthlyPrice}/month
              </>
            ) : (
              <>
                Remove {initialAgents - targetAgents} Agent
                {initialAgents - targetAgents > 1 ? "s" : ""}
              </>
            )
          ) : (
            <>
              <Users className="mr-2 h-4 w-4" />
              {initialAgents} Concurrent Agent{initialAgents > 1 ? "s" : ""} Active
            </>
          )}
        </Button>

        {/* Footer with tooltip */}
        <div className="flex h-4 items-center justify-end">
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="text-muted-foreground flex cursor-help items-center gap-1 text-xs">
                  <Info className="h-3 w-3" />
                  <span>Pricing info</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-xs">
                <div className="space-y-2 text-sm">
                  <p className="font-medium">Additional Agent Pricing</p>
                  <p>• Each additional agent: $350/month</p>
                  <p>• Changes are prorated immediately</p>
                  <p>• Cancellations take effect at billing period end</p>
                  {activeSubscriptions > 0 && (
                    <p className="border-t pt-1">
                      Current additional cost: ${activeSubscriptions * 350}/month
                    </p>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>

        {targetAgents >= maxAgents && (
          <div className="flex items-center gap-2 text-xs text-amber-600">
            <AlertCircle className="h-3 w-3" />
            Maximum of {maxAgents} concurrent agents reached
          </div>
        )}
      </CardContent>
    </Card>
  )
}
