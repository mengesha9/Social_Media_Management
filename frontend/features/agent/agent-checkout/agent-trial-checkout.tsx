"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Loader2, Rocket, CheckCircle, X, Sparkles, Zap, Image, Calendar, Users, Brain, Building, Shield, Palette, HeadphonesIcon, InfoIcon } from "lucide-react"
import { toast } from "@/utils/toast"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { useState, useEffect } from "react"
import { createTrialCheckout } from "@/mutations/stripe/createTrialCheckout"
import { createDirectCheckout } from "@/mutations/stripe/createDirectCheckout"
import { UserInfo } from "@/types/user"
import { cn } from "@/utils/ui/utils"

interface AgentTrialCheckoutProps {
  user: UserInfo
}

export default function AgentTrialCheckout({ user }: AgentTrialCheckoutProps) {
  const [isLoading, setIsLoading] = useState<"standard" | "pro" | "agency" | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<"standard" | "pro" | "agency">("pro")
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")
  const [pendingAgentType, setPendingAgentType] = useState<"twitter" | "linkedin" | undefined>()

  useEffect(() => {
    // Check if there's a pending agent type in sessionStorage
    const storedAgentType = sessionStorage.getItem("pendingAgentType")
    if (storedAgentType === "twitter" || storedAgentType === "linkedin") {
      setPendingAgentType(storedAgentType)
    }
  }, [])

  const handleTrialCheckout = async (planType: "standard" | "pro") => {
    try {
      setIsLoading(planType)
      
      // Check if user has trial availability
      const shouldUseTrial = user.trialAvailability && !user.hasUsedTrial
      
      const { data, error } = shouldUseTrial 
        ? await createTrialCheckout(planType, billingInterval, pendingAgentType)
        : await createDirectCheckout(planType, billingInterval, pendingAgentType)

      if (error) {
        // If trial is not available, retry with direct checkout
        if (error.includes("Trial not available") && shouldUseTrial) {
          const directResult = await createDirectCheckout(planType, billingInterval, pendingAgentType)
          if (directResult.error) {
            toast({
              title: "Failed to start checkout",
              description: directResult.error,
              variant: "destructive",
            })
            return
          }
          if (directResult.data?.url) {
            window.location.href = directResult.data.url
            return
          }
        }
        
        toast({
          title: shouldUseTrial ? "Failed to start trial" : "Failed to start checkout",
          description: error,
          variant: "destructive",
        })
        return
      }

      // Clear the pending agent type from sessionStorage after successful checkout
      if (pendingAgentType) {
        sessionStorage.removeItem("pendingAgentType")
      }

      // Redirect to Stripe checkout
      if (data?.url) {
        window.location.href = data.url
      }
    } catch (error) {
      toast({
        title: "Failed to start checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(null)
    }
  }

  const plans = [
    {
      id: "standard",
      name: "Standard",
      price: billingInterval === "monthly" ? "$250" : "$2,400",
      yearlyPrice: "$2,400",
      monthlyPrice: "$250",
      description: "Perfect for getting started with AI automation",
      features: [
        { text: "Create up to 3 agents", included: true, icon: Users },
        { text: "Run 1 agent at a time", included: true, icon: Rocket },
        { text: "Limited Actions", included: true, icon: Zap },
        { text: "5 Images/month", included: true, icon: Image },
        { text: "Digital Twin with RL", included: true, icon: Brain },
        { text: "Full Twin Customization", included: true, icon: Sparkles },
        { text: "Email Support", included: true, icon: HeadphonesIcon },
        { text: "AI Scheduling", included: false, icon: Calendar },
        { text: "Slack Connect", included: false, icon: Users },
      ],
    },
    {
      id: "pro",
      name: "Pro",
      price: billingInterval === "monthly" ? "$500" : "$4,800",
      yearlyPrice: "$4,800",
      monthlyPrice: "$500",
      badge: "Most Popular",
      description: "Complete automation solution for professionals",
      features: [
        { text: "Create up to 10 agents", included: true, icon: Users },
        { text: "Run 1 agent (add more $350/ea)", included: true, icon: Rocket },
        { text: "Unlimited Actions", included: true, icon: Zap },
        { text: "Unlimited Images", included: true, icon: Image },
        { text: "Digital Twin with RL", included: true, icon: Brain },
        { text: "Full Twin Customization", included: true, icon: Sparkles },
        { text: "AI Scheduling", included: true, icon: Calendar },
        { text: "Hands-off Mode", included: true, icon: Sparkles },
        { text: "Slack Connect", included: true, icon: Users },
      ],
    },
    {
      id: "agency",
      name: "Agency",
      price: "Custom",
      badge: "Enterprise",
      description: "Custom solution with white label, admin panel, and enterprise features",
      features: [
        { text: "Everything in Pro", included: true, icon: Sparkles },
        { text: "Unlimited Platforms", included: true, icon: Rocket },
        { text: "Uncapped Agents", included: true, icon: Users },
        { text: "Admin Dashboard", included: true, icon: Shield },
        { text: "White Labeling", included: true, icon: Palette },
        { text: "Slack Priority Support", included: true, icon: HeadphonesIcon },
        { text: "Custom Integrations", included: true, icon: Building },
        { text: "Dedicated Account Manager", included: true, icon: Users },
        { text: "SLA Guarantees", included: true, icon: Shield },
      ],
    },
  ]

  return (
    <div className="w-full space-y-6 px-4">
      <div className="text-center">
        <h2 className="text-xl sm:text-2xl md:text-3xl font-bold">Choose Your Plan</h2>
      </div>

      <div className="flex justify-center mb-6">
        <div className="inline-flex rounded-lg bg-muted p-1">
          <button
            onClick={() => setBillingInterval("monthly")}
            className={cn(
              "px-3 py-1.5 sm:px-4 sm:py-2 rounded-md text-xs sm:text-sm font-medium transition-all cursor-pointer",
              billingInterval === "monthly"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingInterval("yearly")}
            className={cn(
              "px-3 py-1.5 sm:px-4 sm:py-2 rounded-md text-xs sm:text-sm font-medium transition-all cursor-pointer",
              billingInterval === "yearly"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span className="inline-flex items-center">
              Yearly
              <Badge variant="secondary" className="ml-1.5 sm:ml-2 -my-0.5 sm:-my-1 text-[10px] sm:text-xs">Save 20%</Badge>
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={cn(
              "relative cursor-pointer transition-all",
              selectedPlan === plan.id && "ring-2 ring-primary",
              plan.id === "pro" && "border-primary",
              plan.id === "agency" && "border-gradient-to-r from-purple-500 to-pink-500"
            )}
            onClick={() => setSelectedPlan(plan.id as "standard" | "pro" | "agency")}
          >
            {plan.badge && (
              <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 transform">
                {plan.badge}
              </Badge>
            )}
            
            <CardHeader className="p-4 sm:p-5 lg:p-6">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg sm:text-xl lg:text-2xl">{plan.name}</CardTitle>
                  <CardDescription className="text-xs sm:text-sm lg:text-base mt-1">{plan.description}</CardDescription>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InfoIcon className="h-4 w-4 text-muted-foreground cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <div className="space-y-2">
                      <p className="font-semibold">{plan.name} Plan Features:</p>
                      <ul className="text-xs space-y-1">
                        {plan.features.filter(f => f.included).map((feature, idx) => (
                          <li key={idx} className="flex items-start gap-1">
                            <CheckCircle className="h-3 w-3 text-green-500 mt-0.5 flex-shrink-0" />
                            <span>{feature.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="mt-3">
                <span className="text-2xl sm:text-3xl lg:text-4xl font-bold">{plan.price}</span>
                <span className="text-muted-foreground text-xs sm:text-sm lg:text-base">/{billingInterval === "monthly" ? "month" : "year"}</span>
                {billingInterval === "yearly" && plan.id !== "agency" && (
                  <div className="text-xs sm:text-sm text-muted-foreground mt-1">
                    <span className="line-through">{plan.monthlyPrice} × 12</span>
                    <span className="text-green-600 ml-1 sm:ml-2 block sm:inline">Save $600/year</span>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3 sm:space-y-4 px-4 sm:px-5 lg:px-6 pt-0 pb-4 sm:pb-5">
              <div className="space-y-2">
                {plan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    {feature.included ? (
                      <CheckCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-green-500 flex-shrink-0 mt-0.5" />
                    ) : (
                      <X className="h-3.5 w-3.5 sm:h-4 sm:w-4 lg:h-5 lg:w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
                    )}
                    <span className={cn(
                      "text-xs sm:text-sm leading-relaxed",
                      !feature.included && "text-muted-foreground"
                    )}>
                      {feature.text}
                    </span>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                {plan.id === "agency" ? (
                <Button
                  onClick={(e) => {
                    e.stopPropagation()
                    window.open("https://cal.com/team/squib/agency", "_blank")
                  }}
                  disabled={isLoading !== null}
                  className="w-full"
                  size="default"
                  variant="outline"
                >
                  Contact Sales
                </Button>
              ) : (
                <Button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTrialCheckout(plan.id as "standard" | "pro")
                  }}
                  disabled={isLoading !== null}
                  className="w-full"
                  size="default"
                  variant={plan.id === "pro" ? "primary" : "outline"}
                >
                  {isLoading === plan.id ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    user.trialAvailability && !user.hasUsedTrial 
                      ? "Start 5-Day Free Trial"
                      : "Subscribe Now"
                  )}
                </Button>
              )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="rounded-lg bg-muted/50 p-4 sm:p-6">
        <h3 className="mb-4 text-center text-sm sm:text-base lg:text-lg font-semibold">What's Included in All Plans</h3>
        <div className="flex justify-center">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-4xl">
            <div className="flex items-start gap-2 sm:gap-3">
              <Brain className="h-4 w-4 sm:h-5 sm:w-5 text-primary mt-0.5 flex-shrink-0" />
              <div className="min-w-0">
                <p className="font-medium text-sm sm:text-base">Digital Twin Technology</p>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Proprietary reinforcement learning that creates your authentic AI persona
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 sm:gap-3">
              <Sparkles className="h-4 w-4 sm:h-5 sm:w-5 text-primary mt-0.5 flex-shrink-0" />
              <div className="min-w-0">
                <p className="font-medium text-sm sm:text-base">Full Customization</p>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  Complete control over your digital twin's personality and behavior
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="text-muted-foreground text-center text-[10px] sm:text-xs px-2">
        By starting your trial, you agree to our{" "}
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
