"use client"

import { useState } from "react"
import { usersTable } from "@squib/db/src/schema"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "@/utils/toast"
import { useRouter } from "next/navigation"

type User = typeof usersTable.$inferSelect

interface SubscriptionViewProps {
  user: User
}

export default function SubscriptionView({ user }: SubscriptionViewProps) {
  const router = useRouter()
  const [isCancellingSubscription, setIsCancellingSubscription] = useState(false)

  const handleCreateSubscription = async () => {
    // Simply redirect to payment page - no API call here
    router.push("/dashboard/settings/subscription/pay")
  }

  const handleCancelSubscription = async () => {
    setIsCancellingSubscription(true)
    try {
      const response = await fetch("/api/stripe/cancel-subscription", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || "Failed to cancel subscription")
      }

      toast({
        title: "Subscription Cancelled",
        description: data.message,
        variant: "default",
      })

      // Refresh the page to show updated plan
      window.location.reload()
    } catch (error) {
      console.error("Subscription cancellation failed:", error)
      toast({
        title: "Cancellation Failed",
        description: error instanceof Error ? error.message : "Unknown error occurred",
        variant: "destructive",
      })
    } finally {
      setIsCancellingSubscription(false)
    }
  }

  if (user.plan === "free") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Free Plan</CardTitle>
          <CardDescription>
            You&apos;re currently on the free plan with access to {user.agentLimit} agent(s).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-sm text-muted-foreground">
            Upgrade to monthly plan to unlock additional features and agents.
          </div>
          <Button 
            onClick={handleCreateSubscription}
            className="w-full"
          >
            Upgrade to Monthly Plan
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Plan</CardTitle>
        <CardDescription>
          You&apos;re currently subscribed to the monthly plan.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Plan Details</h4>
            <div className="text-sm text-muted-foreground">
              <div>Plan: Monthly Subscription</div>
              <div>Agent Limit: {user.agentLimit}</div>
              <div>Status: Active</div>
            </div>
          </div>
          
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Account Info</h4>
            <div className="text-sm text-muted-foreground">
              <div>Email: {user.email}</div>
              <div>Customer ID: {user.stripeCustomerId}</div>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t">
          <Button 
            onClick={handleCancelSubscription}
            disabled={isCancellingSubscription}
            variant="destructive"
            className="w-full"
          >
            {isCancellingSubscription ? "Cancelling..." : "Cancel Subscription"}
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            You&apos;ll retain access until the end of your current billing period.
          </p>
        </div>
      </CardContent>
    </Card>
  )
} 