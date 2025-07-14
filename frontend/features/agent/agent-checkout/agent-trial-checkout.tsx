"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, Rocket, CheckCircle } from "lucide-react"
import { toast } from "@/utils/toast"
import { useState } from "react"
import { createTrialCheckout } from "@/mutations/stripe/createTrialCheckout"
import { UserInfo } from "@/types/user"

interface AgentTrialCheckoutProps {
  user: UserInfo
}

export default function AgentTrialCheckout({ user }: AgentTrialCheckoutProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleTrialCheckout = async () => {
    try {
      setIsLoading(true)
      const { data, error } = await createTrialCheckout()

      if (error) {
        toast({
          title: "Failed to start trial",
          description: error,
          variant: "destructive",
        })
        return
      }

      // Redirect to Stripe checkout
      if (data?.url) {
        window.location.href = data.url
      }
    } catch (error) {
      console.error(error)
      toast({
        title: "Failed to start trial",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full">
      <CardHeader className="text-center">
        <div className="bg-primary/10 mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full">
          <Rocket className="text-primary h-6 w-6" />
        </div>
        <CardTitle className="text-xl">Start Your 3-Day Free Trial</CardTitle>
        <CardDescription>
          Get full access to your AI agent for 3 days, then $49/month. Cancel anytime.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-500" />
            <span className="text-sm">Full AI agent functionality</span>
          </div>
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-500" />
            <span className="text-sm">Unlimited posts and interactions</span>
          </div>
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-500" />
            <span className="text-sm">Real-time analytics dashboard</span>
          </div>
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-500" />
            <span className="text-sm">Cancel anytime during trial</span>
          </div>
        </div>

        <div className="border-t pt-4">
          <div className="text-muted-foreground mb-4 text-center text-sm">
            No charges for 3 days. After trial: $49/month
          </div>

          <Button onClick={handleTrialCheckout} disabled={isLoading} className="w-full" size="lg">
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              "Start Free Trial"
            )}
          </Button>
        </div>

        <div className="text-muted-foreground text-center text-xs">
          By starting your trial, you agree to our Terms of Service and Privacy Policy.
        </div>
      </CardContent>
    </Card>
  )
}
