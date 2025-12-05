"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { createDirectCheckout } from "@/mutations/stripe/createDirectCheckout"
import { createTrialCheckout } from "@/mutations/stripe/createTrialCheckout"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import {
  Brain,
  Building,
  Calendar,
  CheckCircle,
  HeadphonesIcon,
  Image,
  InfoIcon,
  Loader2,
  Palette,
  Rocket,
  Shield,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react"
import { useEffect, useState } from "react"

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
          const directResult = await createDirectCheckout(
            planType,
            billingInterval,
            pendingAgentType,
          )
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
      badge: "",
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
        <h2 className="text-xl font-bold sm:text-2xl md:text-3xl">Choose Your Plan</h2>
      </div>

      <div className="mb-6 flex justify-center">
        <div className="bg-muted inline-flex rounded-lg p-1">
          <button
            onClick={() => setBillingInterval("monthly")}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-all sm:px-4 sm:py-2 sm:text-sm",
              billingInterval === "monthly"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Monthly
          </button>
          <button
            onClick={() => setBillingInterval("yearly")}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-all sm:px-4 sm:py-2 sm:text-sm",
              billingInterval === "yearly"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="inline-flex items-center">
              Yearly
              <Badge
                variant="secondary"
                className="-my-0.5 ml-1.5 text-[10px] sm:-my-1 sm:ml-2 sm:text-xs"
              >
                Save 20%
              </Badge>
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
              selectedPlan === plan.id && "ring-primary ring-2",
              plan.id === "pro" && "border-primary",
              plan.id === "agency" && "border-gradient-to-r from-purple-500 to-pink-500",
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
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-lg sm:text-xl lg:text-2xl">{plan.name}</CardTitle>
                  <CardDescription className="mt-1 text-xs sm:text-sm lg:text-base">
                    {plan.description}
                  </CardDescription>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <InfoIcon className="text-muted-foreground h-4 w-4 cursor-help" />
                  </TooltipTrigger>
                  <TooltipContent side="left">
                    <div className="space-y-2">
                      <p className="font-semibold">{plan.name} Plan Features:</p>
                      <ul className="space-y-1 text-xs">
                        {plan.features
                          .filter((f) => f.included)
                          .map((feature, idx) => (
                            <li key={idx} className="flex items-start gap-1">
                              <CheckCircle className="mt-0.5 h-3 w-3 flex-shrink-0 text-green-500" />
                              <span>{feature.text}</span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  </TooltipContent>
                </Tooltip>
              </div>
              <div className="mt-3">
                <span className="text-2xl font-bold sm:text-3xl lg:text-4xl">{plan.price}</span>
                <span className="text-muted-foreground text-xs sm:text-sm lg:text-base">
                  /{billingInterval === "monthly" ? "month" : "year"}
                </span>
                {billingInterval === "yearly" && plan.id !== "agency" && (
                  <div className="text-muted-foreground mt-1 text-xs sm:text-sm">
                    <span className="line-through">{plan.monthlyPrice} × 12</span>
                    <span className="ml-1 block text-green-600 sm:ml-2 sm:inline">
                      Save $600/year
                    </span>
                  </div>
                )}
              </div>
            </CardHeader>

            <CardContent className="space-y-3 px-4 pt-0 pb-4 sm:space-y-4 sm:px-5 sm:pb-5 lg:px-6">
              <div className="space-y-2">
                {plan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    {feature.included ? (
                      <CheckCircle className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-green-500 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
                    ) : (
                      <X className="text-muted-foreground mt-0.5 h-3.5 w-3.5 flex-shrink-0 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
                    )}
                    <span
                      className={cn(
                        "text-xs leading-relaxed sm:text-sm",
                        !feature.included && "text-muted-foreground",
                      )}
                    >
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
                    ) : user.trialAvailability && !user.hasUsedTrial ? (
                      "Start 5-Day Free Trial"
                    ) : (
                      "Subscribe Now"
                    )}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="bg-muted/50 rounded-lg p-4 sm:p-6">
        <h3 className="mb-4 text-center text-sm font-semibold sm:text-base lg:text-lg">
          What's Included in All Plans
        </h3>
        <div className="flex justify-center">
          <div className="grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex items-start gap-2 sm:gap-3">
              <Brain className="text-primary mt-0.5 h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5" />
              <div className="min-w-0">
                <p className="text-sm font-medium sm:text-base">Digital Twin Technology</p>
                <p className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
                  Proprietary reinforcement learning that creates your authentic AI persona
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 sm:gap-3">
              <Sparkles className="text-primary mt-0.5 h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5" />
              <div className="min-w-0">
                <p className="text-sm font-medium sm:text-base">Full Customization</p>
                <p className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
                  Complete control over your digital twin's personality and behavior
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="text-muted-foreground px-2 text-center text-[10px] sm:text-xs">
        By starting your trial, you agree to our{" "}
        <a
          href="https://www.heysquib.com/terms"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-foreground underline underline-offset-2"
        >
          Terms of Service
        </a>{" "}
        and{" "}
        <a
          href="https://www.heysquib.com/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-foreground underline underline-offset-2"
        >
          Privacy Policy
        </a>
        .
      </div>
    </div>
  )
}
