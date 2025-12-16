"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import LandingFooter from "@/features/landing/landing-footer"
import LandingNav from "@/features/landing/navigation/landing-navigation"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import {
  Brain,
  Building,
  Calendar,
  CheckCircle,
  Headphones,
  Image,
  Info,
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

type Feature = {
  text: string
  included: boolean
  icon: React.ElementType
}
type Plan = {
  id: string
  name: string
  price: string
  trialPeriodDays?: number
  badge?: string
  description: string
  features: Feature[]
}

export default function PricingPageNew() {
  const [pricing, setPricing] = useState<PricingModelDetailsRecord | null>(null)
  const [isLoadingPricing, setIsLoadingPricing] = useState(true)
  const [isLoading, setIsLoading] = useState<"standard" | "premium" | "agency" | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<"standard" | "premium" | "agency">("premium")

  useEffect(() => {
    async function fetchPricing() {
      try {
        const response = await fetch("/api/flowglad/pricing")
        if (!response.ok) {
          throw new Error("Failed to fetch pricing")
        }
        const data = await response.json()
        setPricing(data)
      } catch (error) {
        setPricing(null)
      } finally {
        setIsLoadingPricing(false)
      }
    }
    fetchPricing()
  }, [])

  const billingInterval = "monthly"

  const handleSignup = async (planType: "standard" | "premium" | "agency") => {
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

  if (isLoadingPricing) {
    return (
      <>
        <LandingNav />
        <main className="bg-background-secondary flex min-h-screen items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin" />
        </main>
        <LandingFooter />
      </>
    )
  }

  if (!pricing) {
    return (
      <>
        <LandingNav />
        <main className="bg-background-secondary flex min-h-screen items-center justify-center">
          <div>Unable to load pricing at this time.</div>
        </main>
        <LandingFooter />
      </>
    )
  }

  const allProducts = (pricing as any).pricingModel?.products || []

  const filteredPlans: PricingModelDetailsRecord.Product[] =
    allProducts.filter((plan: PricingModelDetailsRecord.Product) => {
      return (
        plan.defaultPrice.unitPrice > 0 &&
        !plan.name.includes("(no trial)") &&
        plan.name.toLowerCase() !== "agency plan" // Exclude duplicate agency plan
      )
    }) || []

  const stringifyPrice = (price: number) => {
    return "$" + (price / 100).toFixed(2).toString()
  }

  const capitalize = (str: string) => {
    return str.replace(
      /\w\S*/g,
      (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase(),
    )
  }

  // Icon mapping for different feature types
  const getFeatureIcon = (featureName: string) => {
    const name = featureName.toLowerCase()
    if (name.includes("agent") || name.includes("user")) return Users
    if (name.includes("platform") || name.includes("rocket")) return Rocket
    if (name.includes("dashboard") || name.includes("admin")) return Shield
    if (name.includes("white label") || name.includes("brand")) return Palette
    if (name.includes("support") || name.includes("help")) return Headphones
    if (name.includes("integration") || name.includes("custom")) return Building
    if (name.includes("image") || name.includes("photo")) return Image
    if (name.includes("schedule") || name.includes("calendar")) return Calendar
    if (name.includes("action") || name.includes("unlimited")) return Zap
    if (name.includes("twin") || name.includes("ai")) return Brain
    if (name.includes("customization") || name.includes("personalize")) return Sparkles
    return CheckCircle
  }

  const getPlanId = (plan: PricingModelDetailsRecord.Product) => {
    if (plan.name.toLowerCase().includes("engagement only")) {
      return "standard"
    } else if (plan.name.toLowerCase().includes("full access")) {
      return "premium"
    } else if (plan.name.toLowerCase().includes("agency")) {
      return "agency"
    }
    return null
  }

  // Enhanced descriptions for each plan
  const getEnhancedDescription = (planId: string, originalDescription: string) => {
    switch (planId) {
      case "standard":
        return "Perfect for getting started with AI automation"
      case "premium":
        return "Complete automation solution for professionals"
      case "agency":
        return "Custom solution with white label, admin panel, and enterprise features"
      default:
        return originalDescription
    }
  }

  const plans: Plan[] = filteredPlans.map((plan: PricingModelDetailsRecord.Product): Plan => {
    const planId = getPlanId(plan) || ""
    return {
      id: planId,
      name: capitalize(plan.name),
      price: stringifyPrice(plan.defaultPrice.unitPrice),
      trialPeriodDays: plan.defaultPrice.trialPeriodDays ?? undefined,
      badge: planId === "premium" ? "Most Popular" : undefined,
      description: getEnhancedDescription(planId, plan.description || ""),
      features: plan.features.map((feature: any) => ({
        text: feature.name,
        included: true,
        icon: getFeatureIcon(feature.name),
      })),
    }
  })

  return (
    <>
      <LandingNav />
      <main className="bg-background-secondary min-h-screen">
        <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
          <div className="space-y-4 text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Choose Your Plan
            </h1>
            <p className="text-muted-foreground mx-auto max-w-2xl text-lg sm:text-xl">
              Start with a 3-day free trial. No credit card required.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
            {plans.map((plan) => (
              <Card
                key={plan.id}
                className={cn(
                  "relative flex cursor-pointer flex-col transition-all hover:shadow-lg",
                  selectedPlan === plan.id && "ring-primary ring-2",
                  plan.id === "premium" && "border-primary border-2 shadow-md",
                )}
                onClick={() => setSelectedPlan(plan.id as "standard" | "premium" | "agency")}
              >
                {plan.badge && (
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 transform bg-purple-600 hover:bg-purple-700">
                    {plan.badge}
                  </Badge>
                )}

                <CardHeader className="space-y-4 p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-2">
                      <CardTitle className="text-2xl font-bold">{plan.name}</CardTitle>
                      <CardDescription className="text-base">{plan.description}</CardDescription>
                    </div>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="text-muted-foreground ml-2 h-5 w-5 flex-shrink-0 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent side="left" className="max-w-xs">
                        <div className="space-y-2">
                          <p className="font-semibold">{plan.name} Plan Features:</p>
                          <ul className="space-y-1 text-xs">
                            {plan.features
                              .filter((f) => f.included)
                              .map((feature, idx) => (
                                <li key={idx} className="flex items-start gap-1.5">
                                  <CheckCircle className="mt-0.5 h-3 w-3 shrink-0 text-green-500" />
                                  <span>{feature.text}</span>
                                </li>
                              ))}
                          </ul>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  </div>

                  <div className="pt-2">
                    <div className="flex items-baseline gap-1">
                      <span className="text-4xl font-bold">{plan.price}</span>
                      <span className="text-muted-foreground text-base">
                        /{billingInterval === "monthly" ? "month" : "year"}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col space-y-6 px-6 pb-6">
                  <div className="flex-1 space-y-3">
                    {plan.features.map((feature, idx) => {
                      const Icon = feature.icon
                      return (
                        <div key={idx} className="flex items-start gap-3">
                          {feature.included ? (
                            <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-500" />
                          ) : (
                            <X className="text-muted-foreground mt-0.5 h-5 w-5 shrink-0" />
                          )}
                          <span
                            className={cn(
                              "text-sm leading-relaxed",
                              !feature.included && "text-muted-foreground line-through",
                            )}
                          >
                            {feature.text}
                          </span>
                        </div>
                      )
                    })}
                  </div>

                  <div className="pt-4">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation()
                        handleSignup(plan.id as "standard" | "premium" | "agency")
                      }}
                      disabled={isLoading !== null}
                      className="w-full"
                      size="lg"
                      variant={plan.id === "premium" ? "primary" : "outline"}
                    >
                      {isLoading === plan.id ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Processing...
                        </>
                      ) : plan.id === "agency" ? (
                        "Contact Sales"
                      ) : (
                        <>
                          {plan.trialPeriodDays
                            ? `Start ${plan.trialPeriodDays}-Day Free Trial`
                            : "Get Started"}
                        </>
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="bg-muted/50 mt-16 rounded-lg p-8">
            <h3 className="mb-6 text-center text-lg font-semibold">What's Included in All Plans</h3>
            <div className="flex justify-center">
              <div className="grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
                <div className="flex items-start gap-3">
                  <Brain className="text-primary mt-1 h-6 w-6 shrink-0" />
                  <div>
                    <p className="mb-1 text-base font-medium">Digital Twin Technology</p>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      Proprietary reinforcement learning that creates your authentic AI persona
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Sparkles className="text-primary mt-1 h-6 w-6 shrink-0" />
                  <div>
                    <p className="mb-1 text-base font-medium">Full Customization</p>
                    <p className="text-muted-foreground text-sm leading-relaxed">
                      Complete control over your digital twin's personality and behavior
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <LandingFooter />
    </>
  )
}
