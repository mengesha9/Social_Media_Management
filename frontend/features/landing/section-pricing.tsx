"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/utils/ui/utils"
import { PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import { User } from "@supabase/supabase-js"
import { Brain, CheckCircle, Loader2, Shield, Sparkles, X } from "lucide-react"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

type Feature = {
  text: string
  included: boolean
}

type Plan = {
  id: string
  name: string
  price: string
  priceSuffix: string
  description: string
  features: Feature[]
}

// Product IDs for reliable plan detection
const PLAN_PRODUCT_IDS = {
  engagement_only: "prod_8koolHjS2xPjyWKUPBFpi",
  full_access: "prod_0UDzCBGe4OxT80jaqTRkh",
  agency: "prod_ZHxRWNHCkFLhMJfQT1sxA",
} as const

export default function SectionPricing() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")
  const [pricing, setPricing] = useState<PricingModelDetailsRecord | null>(null)
  const [isLoadingPricing, setIsLoadingPricing] = useState(true)

  useEffect(() => {
    const supabase = createClient()

    // Get initial user
    supabase.auth.getUser().then(({ data }) => {
      setUser(data.user)
      setLoading(false)
    })

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => subscription.unsubscribe()
  }, [])

  // Fetch pricing from API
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

  const handleSignup = (planType: "starter" | "fullaccess") => {
    // If user is logged in, redirect to checkout page
    if (user) {
      // Map plan types: starter -> standard, fullaccess -> premium
      const checkoutPlanType = planType === "starter" ? "standard" : "premium"
      router.push(
        `/dashboard/agents/checkout-new?plan=${checkoutPlanType}&billing=${billingInterval}`,
      )
    } else {
      // Not logged in, go to signup
      router.push(`/accounts/sign-up?plan=${planType}&billing=${billingInterval}`)
    }
  }

  const stringifyPrice = (price: number) => {
    return "$" + (price / 100).toFixed(2).toString()
  }

  const getPlanId = (plan: PricingModelDetailsRecord.Product) => {
    if (plan.id === PLAN_PRODUCT_IDS.engagement_only) {
      return "starter"
    } else if (plan.id === PLAN_PRODUCT_IDS.full_access) {
      return "fullaccess"
    } else if (plan.id === PLAN_PRODUCT_IDS.agency) {
      return "agency"
    }
    // Fallback to name matching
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

  const getPlanDisplayInfo = (planId: string) => {
    switch (planId) {
      case "starter":
        return {
          name: "Starter Agent",
          description: "For individuals focused on engagement only",
          features: [
            { text: "Engagement only agent", included: true },
            { text: "Replies and interactions only", included: true },
            { text: "One platform", included: true },
            { text: "No content creation", included: false },
            { text: "No scheduling", included: false },
          ],
        }
      case "fullaccess":
        return {
          name: "Full Access Agent",
          description: "Best for individuals managing one brand",
          features: [
            { text: "One full access agent", included: true },
            { text: "Content creation and scheduling", included: true },
            { text: "Engagement and replies", included: true },
            { text: "Persona training and customization", included: true },
            { text: "LinkedIn or X per agent", included: true },
            { text: "Standard support", included: true },
          ],
        }
      case "agency":
        return {
          name: "Agency",
          description: "For agencies managing multiple clients and platforms",
          features: [
            { text: "Platform access plus per client agents", included: true },
            { text: "Access to all supported platforms", included: true },
            { text: "Multi client dashboards", included: true },
            { text: "Approval and oversight workflows", included: true },
            { text: "Admin panel", included: true },
            { text: "White labeling", included: true },
            { text: "Slack priority support", included: true },
            { text: "Dedicated account manager", included: true },
            { text: "Enterprise security and permissions", included: true },
          ],
        }
      default:
        return null
    }
  }

  const getPriceSuffix = (planId: string) => {
    if (planId === "agency") {
      return billingInterval === "yearly" ? "per year" : "per month"
    }
    return billingInterval === "yearly" ? "per agent per year" : "per agent per month"
  }

  const getPriceDisplay = (planId: string, price: string) => {
    if (planId === "agency") {
      return `Starting at ${price}`
    }
    return price
  }

  // Build plans from API data
  const allProducts = (pricing as any)?.pricingModel?.products || []
  const targetIntervalUnit = billingInterval === "monthly" ? "month" : "year"
  const filteredProducts: PricingModelDetailsRecord.Product[] = allProducts.filter(
    (plan: PricingModelDetailsRecord.Product) => {
      const defaultPriceInterval =
        "intervalUnit" in plan.defaultPrice ? plan.defaultPrice.intervalUnit : null
      return (
        plan.defaultPrice.unitPrice > 0 &&
        !plan.name.includes("(no trial)") &&
        plan.name.toLowerCase() !== "agency plan" &&
        defaultPriceInterval === targetIntervalUnit
      )
    },
  )

  const planOrder = ["starter", "fullaccess", "agency"]
  const plans: Plan[] = filteredProducts
    .map((product: PricingModelDetailsRecord.Product): Plan | null => {
      const planId = getPlanId(product)
      if (!planId) return null

      const displayInfo = getPlanDisplayInfo(planId)
      if (!displayInfo) return null

      const price = stringifyPrice(product.defaultPrice.unitPrice)
      return {
        id: planId,
        name: displayInfo.name,
        price: getPriceDisplay(planId, price),
        priceSuffix: getPriceSuffix(planId),
        description: displayInfo.description,
        features: displayInfo.features,
      }
    })
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => planOrder.indexOf(a.id) - planOrder.indexOf(b.id))

  // Show loading state while fetching pricing
  if (isLoadingPricing) {
    return (
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-24">
      <div className="space-y-4 text-center sm:space-y-6">
        <h2 className="text-foreground text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
          Simple pricing based on how you operate
        </h2>
        <p className="text-muted-foreground mx-auto max-w-2xl text-base sm:text-lg lg:text-xl">
          Pay per agent as an individual, or unlock the full platform for your agency.
        </p>
      </div>

      {/* Billing interval toggle */}
      <div className="mt-8 flex items-center justify-center gap-3">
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

      <div className="mx-auto mt-8 grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-6 xl:max-w-none xl:gap-8">
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={cn(
              "relative flex flex-col transition-all hover:shadow-lg",
              plan.id === "fullaccess" && "ring-primary ring-2",
            )}
          >
            <CardHeader className="space-y-4 p-6">
              <div className="flex-1 space-y-2">
                <CardTitle className="text-2xl font-bold">{plan.name}</CardTitle>
                <CardDescription className="min-h-[48px] text-base">
                  {plan.description}
                </CardDescription>
              </div>
              <div className="pt-2">
                <div className="text-3xl font-bold">{plan.price}</div>
                <div className="text-muted-foreground text-base">/{plan.priceSuffix}</div>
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
                {plan.id === "agency" ? (
                  <Button
                    onClick={() => window.open("https://cal.com/team/squib/agency", "_blank")}
                    className="w-full"
                    size="lg"
                    variant="outline"
                  >
                    Contact Sales
                  </Button>
                ) : (
                  <Button
                    onClick={() => handleSignup(plan.id as "starter" | "fullaccess")}
                    className="w-full"
                    size="lg"
                    variant="primary"
                  >
                    Start Free Trial
                  </Button>
                )}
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
    </section>
  )
}
