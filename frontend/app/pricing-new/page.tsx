"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import LandingFooter from "@/features/landing/landing-footer"
import LandingNav from "@/features/landing/navigation/landing-navigation"
import { createClient } from "@/lib/supabase/client"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import { User } from "@supabase/supabase-js"
import {
  Brain,
  Calendar,
  CheckCircle,
  Headphones,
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
  const [isLoading, setIsLoading] = useState<"starter" | "fullaccess" | "agency" | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<"starter" | "fullaccess" | "agency">(
    "fullaccess",
  )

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

  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")

  const [user, setUser] = useState<User | null>(null)
  const [loadingAuth, setLoadingAuth] = useState(true)

  useEffect(() => {
    const checkAuth = async () => {
      const supabase = createClient()
      const {
        data: { user },
      } = await supabase.auth.getUser()
      setUser(user)
      setLoadingAuth(false)
    }

    checkAuth()

    // Subscribe to auth changes
    const supabase = createClient()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  const handleSignup = async (planType: "starter" | "fullaccess" | "agency") => {
    try {
      setIsLoading(planType)

      // If user is logged in, redirect to checkout page
      if (user) {
        // Map plan types: starter -> standard, fullaccess -> premium
        const checkoutPlanType =
          planType === "starter" ? "standard" : planType === "fullaccess" ? "premium" : "agency"
        // Pass billing interval to checkout page
        window.location.href = `/dashboard/agents/checkout-new?plan=${checkoutPlanType}&billing=${billingInterval}`
      } else {
        // Not logged in, go to signup
        window.location.href = `/accounts/sign-up?plan=${planType}&billing=${billingInterval}`
      }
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

  // Filter products by billing interval - only show products whose defaultPrice matches selected interval
  const targetIntervalUnit = billingInterval === "monthly" ? "month" : "year"
  const filteredPlans: PricingModelDetailsRecord.Product[] =
    allProducts.filter((plan: PricingModelDetailsRecord.Product) => {
      const defaultPriceInterval =
        "intervalUnit" in plan.defaultPrice ? plan.defaultPrice.intervalUnit : null
      return (
        plan.defaultPrice.unitPrice > 0 &&
        !plan.name.includes("(no trial)") &&
        plan.name.toLowerCase() !== "agency plan" && // Exclude duplicate agency plan
        defaultPriceInterval === targetIntervalUnit
      )
    }) || []

  const stringifyPrice = (price: number) => {
    return "$" + (price / 100).toFixed(2).toString()
  }

  // Product IDs for reliable plan detection
  const PLAN_PRODUCT_IDS = {
    engagement_only: "prod_8koolHjS2xPjyWKUPBFpi",
    full_access: "prod_0UDzCBGe4OxT80jaqTRkh",
    agency: "prod_ZHxRWNHCkFLhMJfQT1sxA",
  } as const

  const getPlanId = (plan: PricingModelDetailsRecord.Product) => {
    // Use product IDs for reliable detection (works regardless of product name changes)
    if (plan.id === PLAN_PRODUCT_IDS.engagement_only) {
      return "starter"
    } else if (plan.id === PLAN_PRODUCT_IDS.full_access) {
      return "fullaccess"
    } else if (plan.id === PLAN_PRODUCT_IDS.agency) {
      return "agency"
    }
    // Fallback to name matching for backward compatibility
    const nameLower = plan.name.toLowerCase()
    if (nameLower.includes("engagement only") || nameLower.includes("starter agent")) {
      return "starter"
    } else if (nameLower.includes("full access")) {
      return "fullaccess"
    } else if (nameLower.includes("agency")) {
      return "agency"
    }
    return null
  }

  const getPlanDisplayName = (planId: string) => {
    switch (planId) {
      case "starter":
        return "Starter Agent"
      case "fullaccess":
        return "Full Access Agent"
      case "agency":
        return "Agency"
      default:
        return ""
    }
  }

  // Enhanced descriptions for each plan
  const getEnhancedDescription = (planId: string) => {
    switch (planId) {
      case "starter":
        return "For individuals focused on engagement only"
      case "fullaccess":
        return "Best for individuals managing one brand"
      case "agency":
        return "For agencies managing multiple clients and platforms"
      default:
        return ""
    }
  }

  // Custom features for each plan based on PDF requirements
  const getPlanFeatures = (planId: string): Feature[] => {
    switch (planId) {
      case "starter":
        return [
          { text: "Engagement only agent", included: true, icon: Users },
          { text: "Replies and interactions only", included: true, icon: Zap },
          { text: "One platform", included: true, icon: Rocket },
          { text: "No content creation", included: false, icon: X },
          { text: "No scheduling", included: false, icon: Calendar },
        ]
      case "fullaccess":
        return [
          { text: "One full access agent", included: true, icon: Users },
          { text: "Content creation and scheduling", included: true, icon: Calendar },
          { text: "Engagement and replies", included: true, icon: Zap },
          { text: "Persona training and customization", included: true, icon: Sparkles },
          { text: "LinkedIn or X per agent", included: true, icon: Rocket },
          { text: "Standard support", included: true, icon: Headphones },
        ]
      case "agency":
        return [
          { text: "Platform access plus per client agents", included: true, icon: Users },
          { text: "Access to all supported platforms", included: true, icon: Rocket },
          { text: "Multi client dashboards", included: true, icon: Shield },
          { text: "Approval and oversight workflows", included: true, icon: CheckCircle },
          { text: "Admin panel", included: true, icon: Shield },
          { text: "White labeling", included: true, icon: Palette },
          { text: "Slack priority support", included: true, icon: Headphones },
          { text: "Dedicated account manager", included: true, icon: Users },
          { text: "Enterprise security and permissions", included: true, icon: Shield },
        ]
      default:
        return []
    }
  }

  const getPriceDisplay = (planId: string, price: string) => {
    if (planId === "agency") {
      // Show actual price for agency - "Starting at $X" format
      return `Starting at ${price}`
    }
    return price
  }

  const getPriceSuffix = (planId: string) => {
    if (planId === "agency") {
      return billingInterval === "yearly" ? "per year" : "per month"
    }
    return billingInterval === "yearly" ? "per agent per year" : "per agent per month"
  }

  const planOrder = ["starter", "fullaccess", "agency"]

  const plans: Plan[] = filteredPlans
    .map((plan: PricingModelDetailsRecord.Product): Plan => {
      const planId = getPlanId(plan) || ""
      // Use defaultPrice directly since we already filtered by billing interval
      const price = stringifyPrice(plan.defaultPrice.unitPrice)
      return {
        id: planId,
        name: getPlanDisplayName(planId),
        price: getPriceDisplay(planId, price),
        trialPeriodDays:
          "trialPeriodDays" in plan.defaultPrice
            ? (plan.defaultPrice.trialPeriodDays ?? undefined)
            : undefined,
        badge: undefined, // Remove "Most Popular" badge
        description: getEnhancedDescription(planId),
        features: getPlanFeatures(planId),
      }
    })
    .sort((a, b) => planOrder.indexOf(a.id) - planOrder.indexOf(b.id))

  return (
    <>
      <LandingNav />
      <main className="bg-background-secondary min-h-screen">
        <div className="mx-auto w-full max-w-7xl space-y-8 px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
          <div className="space-y-4 text-center">
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Simple pricing based on how you operate
            </h1>
            <p className="text-muted-foreground mx-auto max-w-2xl text-lg sm:text-xl">
              Pay per agent as an individual, or unlock the full platform for your agency.
            </p>
          </div>

          {/* Billing interval toggle */}
          <div className="flex items-center justify-center gap-3">
            <span
              className={cn(
                "text-sm font-medium",
                billingInterval === "monthly" ? "text-foreground" : "text-muted-foreground",
              )}
            >
              Pay Monthly
            </span>
            <Switch
              checked={billingInterval === "yearly"}
              onCheckedChange={(checked) => setBillingInterval(checked ? "yearly" : "monthly")}
              size="large"
            />
            <span
              className={cn(
                "inline-flex items-center gap-2 text-sm font-medium",
                billingInterval === "yearly" ? "text-foreground" : "text-muted-foreground",
              )}
            >
              Pay Yearly
              <Badge className="bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300">
                Save 30%
              </Badge>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
            {plans.map((plan) => (
              <Card
                key={plan.id}
                className={cn(
                  "relative flex cursor-pointer flex-col transition-all hover:shadow-lg",
                  selectedPlan === plan.id && "ring-primary ring-2",
                )}
                onClick={() => setSelectedPlan(plan.id as "starter" | "fullaccess" | "agency")}
              >
                <CardHeader className="space-y-4 p-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1 space-y-2">
                      <CardTitle className="text-2xl font-bold">{plan.name}</CardTitle>
                      <CardDescription className="min-h-[48px] text-base">
                        {plan.description}
                      </CardDescription>
                    </div>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Info className="text-muted-foreground ml-2 h-5 w-5 flex-shrink-0 cursor-help" />
                      </TooltipTrigger>
                      <TooltipContent side="left" className="max-w-xs">
                        <div className="space-y-2">
                          <p className="font-semibold">{plan.name} Features:</p>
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
                    <div className="flex flex-wrap items-baseline gap-1">
                      <span className="text-3xl font-bold">{plan.price}</span>
                      <span className="text-muted-foreground text-base">
                        /{getPriceSuffix(plan.id)}
                        {/* {plan.id === "agency" ? getPriceSuffix(plan.id) : `/${getPriceSuffix(plan.id)}`} */}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col px-6 pb-6">
                  <div className="space-y-3">
                    {plan.features.map((feature, idx) => (
                      <div key={idx} className="flex items-start gap-3">
                        {feature.included ? (
                          <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-500" />
                        ) : (
                          <X className="text-muted-foreground mt-0.5 h-5 w-5 shrink-0" />
                        )}
                        <span
                          className={cn(
                            "text-sm leading-relaxed",
                            !feature.included && "text-muted-foreground",
                          )}
                        >
                          {feature.text}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-auto pt-4">
                    <Button
                      onClick={(e) => {
                        e.stopPropagation()
                        if (plan.id === "agency") {
                          window.open("https://cal.com/team/squib/agency", "_blank")
                        } else {
                          handleSignup(plan.id as "starter" | "fullaccess" | "agency")
                        }
                      }}
                      disabled={isLoading !== null}
                      className="w-full"
                      size="lg"
                      variant={plan.id === "agency" ? "outline" : "primary"}
                    >
                      {isLoading === plan.id ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Processing...
                        </>
                      ) : plan.id === "agency" ? (
                        "Contact Sales"
                      ) : (
                        "Start Free Trial"
                      )}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="bg-muted/50 mt-16 rounded-lg p-8">
            <h3 className="mb-6 text-center text-lg font-semibold">Included in all plans</h3>
            <div className="flex justify-center">
              <div className="grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-3">
                <div className="flex items-start gap-3">
                  <Brain className="text-primary mt-1 h-6 w-6 shrink-0" />
                  <div>
                    <p className="mb-1 text-base font-medium">Digital persona training</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Sparkles className="text-primary mt-1 h-6 w-6 shrink-0" />
                  <div>
                    <p className="mb-1 text-base font-medium">Brand voice customization</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Shield className="text-primary mt-1 h-6 w-6 shrink-0" />
                  <div>
                    <p className="mb-1 text-base font-medium">Secure account connections</p>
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
