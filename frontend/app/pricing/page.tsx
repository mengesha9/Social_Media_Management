"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import LandingFooter from "@/features/landing/landing-footer"
import LandingNav from "@/features/landing/navigation/landing-navigation"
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
import { useState } from "react"

export default function PricingPage() {
  const [isLoading, setIsLoading] = useState<"standard" | "pro" | "agency" | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<"standard" | "pro" | "agency">("pro")
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")

  const handleSignup = async (planType: "standard" | "pro") => {
    try {
      setIsLoading(planType)
      // Redirect to signup with plan info
      window.location.href = `/accounts/sign-up?plan=${planType}&billing=${billingInterval}`
    } catch (error) {
      toast({
        title: "Failed to redirect",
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
    <>
      <LandingNav />
      <main className="bg-background-secondary min-h-screen">
        <div className="mx-auto w-full max-w-7xl space-y-4 px-4 py-12 sm:space-y-6 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
          <div className="space-y-4 text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Choose Your Plan
            </h1>
            <p className="text-muted-foreground mx-auto max-w-2xl text-lg sm:text-xl">
              Start with a 5-day free trial. No credit card required.
            </p>
          </div>

          <div className="mb-8 flex justify-center">
            <div className="bg-muted inline-flex rounded-lg p-1">
              <button
                onClick={() => setBillingInterval("monthly")}
                className={cn(
                  "cursor-pointer rounded-md px-4 py-2 text-sm font-medium transition-all",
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
                  "cursor-pointer rounded-md px-4 py-2 text-sm font-medium transition-all",
                  billingInterval === "yearly"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Yearly
                <Badge variant="secondary" className="-my-1 ml-2">
                  Save 20%
                </Badge>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:gap-6 lg:grid-cols-3">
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

                <CardHeader className="p-4 sm:p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-xl sm:text-2xl">{plan.name}</CardTitle>
                      <CardDescription className="text-sm sm:text-base">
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
                  <div className="mt-3 sm:mt-4">
                    <span className="text-3xl font-bold sm:text-4xl">{plan.price}</span>
                    <span className="text-muted-foreground text-sm sm:text-base">
                      /{billingInterval === "monthly" ? "month" : "year"}
                    </span>
                    {billingInterval === "yearly" && plan.id !== "agency" && (
                      <div className="text-muted-foreground mt-1 text-sm">
                        <span className="line-through">{plan.monthlyPrice} × 12</span>
                        <span className="ml-2 text-green-600">Save $600/year</span>
                      </div>
                    )}
                  </div>
                </CardHeader>

                <CardContent className="space-y-4 px-4 pt-0 pb-3 sm:px-6 sm:pb-4">
                  <div className="space-y-2">
                    {plan.features.map((feature, idx) => (
                      <div key={idx} className="flex items-center gap-2 sm:gap-3">
                        {feature.included ? (
                          <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-500 sm:h-5 sm:w-5" />
                        ) : (
                          <X className="text-muted-foreground h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5" />
                        )}
                        <span
                          className={cn(
                            "text-xs sm:text-sm",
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
                        size="lg"
                        variant="outline"
                      >
                        Contact Sales
                      </Button>
                    ) : (
                      <Button
                        onClick={(e) => {
                          e.stopPropagation()
                          handleSignup(plan.id as "standard" | "pro")
                        }}
                        disabled={isLoading !== null}
                        className="w-full"
                        size="lg"
                        variant={plan.id === "pro" ? "primary" : "outline"}
                      >
                        {isLoading === plan.id ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Processing...
                          </>
                        ) : (
                          "Start 5-Day Free Trial"
                        )}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="bg-muted/50 mt-12 rounded-lg p-6 sm:p-8">
            <h3 className="mb-3 text-center text-base font-semibold sm:mb-4 sm:text-lg">
              What's Included in All Plans
            </h3>
            <div className="flex justify-center">
              <div className="grid max-w-4xl grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2">
                <div className="flex items-start gap-3">
                  <Brain className="text-primary mt-0.5 h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5" />
                  <div>
                    <p className="text-sm font-medium sm:text-base">Digital Twin Technology</p>
                    <p className="text-muted-foreground text-xs sm:text-sm">
                      Proprietary reinforcement learning that creates your authentic AI persona
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Sparkles className="text-primary mt-0.5 h-4 w-4 flex-shrink-0 sm:h-5 sm:w-5" />
                  <div>
                    <p className="text-sm font-medium sm:text-base">Full Customization</p>
                    <p className="text-muted-foreground text-xs sm:text-sm">
                      Complete control over your digital twin's personality and behavior
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="text-muted-foreground text-center text-xs">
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
      </main>
      <LandingFooter />
    </>
  )
}
