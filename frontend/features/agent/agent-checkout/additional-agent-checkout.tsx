"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, Zap, Users, Rocket, CheckCircle } from "lucide-react"
import { toast } from "@/utils/toast"
import { useState } from "react"
import { UserInfo } from "@/types/user"
import { createAdditionalAgentCheckout } from "@/mutations/stripe/createAdditionalAgentCheckout"

interface AdditionalAgentCheckoutProps {
  user: UserInfo
}

export default function AdditionalAgentCheckout({ user }: AdditionalAgentCheckoutProps) {
  const [isLoading, setIsLoading] = useState(false)

  const handleCheckout = async () => {
    try {
      setIsLoading(true)
      const { data, error } = await createAdditionalAgentCheckout()

      if (error) {
        toast({
          title: "Failed to start checkout",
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
        title: "Failed to start checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="w-full space-y-6">
      <Card className="border-primary relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent" />
        <CardHeader className="relative">
          <div className="flex items-start justify-between">
            <div>
              <CardTitle className="text-2xl">Additional Agent Slot</CardTitle>
              <CardDescription className="mt-2">
                Add the ability to run one more agent concurrently
              </CardDescription>
            </div>
            <Badge variant="secondary" className="text-lg px-3 py-1">
              $350/month
            </Badge>
          </div>
          
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-primary" />
              <span className="text-muted-foreground">
                Currently running: {user.concurrentAgentLimit} agent{user.concurrentAgentLimit > 1 ? 's' : ''} at a time
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Rocket className="h-5 w-5 text-green-500" />
              <span className="font-medium">
                After purchase: Run {user.concurrentAgentLimit + 1} agents simultaneously
              </span>
            </div>
          </div>
        </CardHeader>

        <CardContent className="relative space-y-6">
          <div className="space-y-3">
            <h4 className="font-semibold text-sm">What's included:</h4>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                <span className="text-sm">Run one additional agent concurrently</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                <span className="text-sm">No interruption to currently running agents</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                <span className="text-sm">Instant activation upon payment</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                <span className="text-sm">Cancel anytime - pro-rated billing</span>
              </div>
            </div>
          </div>

          <div className="bg-muted/50 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Zap className="h-5 w-5 text-primary mt-0.5" />
              <div>
                <p className="font-medium text-sm">Pro Tip</p>
                <p className="text-sm text-muted-foreground mt-1">
                  Each additional agent slot allows you to scale your social media presence across multiple accounts or platforms simultaneously.
                </p>
              </div>
            </div>
          </div>

          <Button
            onClick={handleCheckout}
            disabled={isLoading}
            className="w-full"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Processing...
              </>
            ) : (
              "Add Agent Slot - $350/month"
            )}
          </Button>

          <p className="text-xs text-muted-foreground text-center">
            This will be added to your existing Pro subscription. You can manage all subscriptions from your account settings.
          </p>
        </CardContent>
      </Card>

      <div className="text-muted-foreground text-center text-xs">
        By proceeding, you agree to our{" "}
        <a 
          href="https://www.heysquib.com/terms" 
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Terms of Service
        </a>{" "}
        and{" "}
        <a 
          href="https://www.heysquib.com/privacy" 
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Privacy Policy
        </a>.
      </div>
    </div>
  )
}