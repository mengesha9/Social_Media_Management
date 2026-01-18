"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import { useBilling } from "@flowglad/react"
import { Brain, CheckCircle, Loader2, Sparkles, X } from "lucide-react"
import { useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

type Feature = {
  text: string
  included: boolean
  icon: React.ElementType
}
type Plan = {
  id: string
  priceId: string
  name: string
  price: string
  trialPeriodDays?: number
  badge?: string
  description: string
  features: Feature[]
}

type AgentTrialCheckoutNewProps = {
  user: UserInfo
}

// Match exact productIds from subscription flow (working flow)
const PLAN_PRODUCT_IDS = {
  standard: "prod_8koolHjS2xPjyWKUPBFpi", // engagement_only
  premium: "prod_0UDzCBGe4OxT80jaqTRkh", // full_access
  agency: "prod_ZHxRWNHCkFLhMJfQT1sxA", // agency
} as const

export default function AgentTrialCheckoutNew({ user }: AgentTrialCheckoutNewProps) {
  const searchParams = useSearchParams()
  const planFromUrl = searchParams?.get("plan") as "standard" | "premium" | "agency" | null
  const billingFromUrl = searchParams?.get("billing") as "monthly" | "yearly" | null

  const { catalog, subscriptions, createCheckoutSession, loaded, reload } = useBilling()
  const [isLoading, setIsLoading] = useState<"standard" | "premium" | "agency" | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<"standard" | "premium" | "agency">(
    planFromUrl || "premium",
  )
  const [pendingAgentType, setPendingAgentType] = useState<"twitter" | "linkedin" | "reddit">()
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">(
    billingFromUrl || "monthly",
  )

  // Use catalog from useBilling() instead of separate pricing fetch (matches working subscription flow)
  // Filter products by billing interval - only show products whose defaultPrice matches selected interval
  const targetIntervalUnit = billingInterval === "monthly" ? "month" : "year"
  const filteredPlans: PricingModelDetailsRecord.Product[] =
    catalog?.products?.filter((plan: PricingModelDetailsRecord.Product) => {
      const defaultPriceInterval =
        "intervalUnit" in plan.defaultPrice ? plan.defaultPrice.intervalUnit : null
      return (
        plan.defaultPrice.unitPrice > 0 &&
        !plan.name.includes("(no trial)") &&
        defaultPriceInterval === targetIntervalUnit
      )
    }) || []

  const noTrialPlans: PricingModelDetailsRecord.Product[] =
    catalog?.products?.filter(
      (plan: PricingModelDetailsRecord.Product) =>
        plan.defaultPrice.unitPrice > 0 && plan.name.includes("(no trial)"),
    ) || []

  const getPlanId = (plan: PricingModelDetailsRecord.Product) => {
    // Use product IDs for reliable detection (works regardless of product name changes)
    if (plan.id === PLAN_PRODUCT_IDS.standard) {
      return "standard"
    } else if (plan.id === PLAN_PRODUCT_IDS.premium) {
      return "premium"
    } else if (plan.id === PLAN_PRODUCT_IDS.agency) {
      return "agency"
    }
    // Fallback to name matching for backward compatibility
    const nameLower = plan.name.toLowerCase()
    if (nameLower.includes("engagement only") || nameLower.includes("starter agent")) {
      return "standard"
    } else if (nameLower.includes("full access")) {
      return "premium"
    } else if (nameLower.includes("agency")) {
      return "agency"
    }
    return null
  }
  const stringifyPrice = (price: number) => {
    return "$" + (price / 100).toFixed(2).toString()
  }

  // Get price suffix based on plan and billing interval
  const getPriceSuffix = (planId: string) => {
    if (planId === "agency") {
      return billingInterval === "yearly" ? "per year" : "per month"
    }
    return billingInterval === "yearly" ? "per agent per year" : "per agent per month"
  }

  // Get plan display information to match landing page
  const getPlanDisplayInfo = (planId: string) => {
    switch (planId) {
      case "standard":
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
          priceSuffix: "per agent per month",
        }
      case "premium":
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
          priceSuffix: "per agent per month",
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
          priceSuffix: "per month",
        }
      default:
        return null
    }
  }

  // Plan order to match landing page: Starter Agent → Full Access Agent → Agency
  const planOrder = ["standard", "premium", "agency"]

  const plans: Plan[] = filteredPlans
    .map((plan: PricingModelDetailsRecord.Product): Plan | null => {
      const planId = getPlanId(plan)
      if (!planId) return null

      const displayInfo = getPlanDisplayInfo(planId)
      if (!displayInfo) return null

      // Use defaultPrice directly since we already filtered by billing interval
      return {
        id: planId,
        priceId: plan.defaultPrice.id,
        name: displayInfo.name,
        price: stringifyPrice(plan.defaultPrice.unitPrice),
        trialPeriodDays:
          "trialPeriodDays" in plan.defaultPrice
            ? (plan.defaultPrice.trialPeriodDays ?? undefined)
            : undefined,
        description: displayInfo.description,
        features: displayInfo.features.map((feature) => ({
          text: feature.text,
          included: feature.included,
          icon: CheckCircle,
        })),
      }
    })
    .filter((plan): plan is Plan => plan !== null)
    .sort((a, b) => {
      const indexA = planOrder.indexOf(a.id)
      const indexB = planOrder.indexOf(b.id)
      // If plan not in order list, put it at the end
      if (indexA === -1) return 1
      if (indexB === -1) return -1
      return indexA - indexB
    })

  // Check if user has trial availability
  const shouldUseTrial = !subscriptions?.some((subscription) => !subscription.isFreePlan)
  // Get no trial price id's if user has already used trial
  const noTrialPriceIds: Record<"standard" | "premium" | "agency", string> = noTrialPlans.reduce(
    (acc, plan) => {
      const planId = getPlanId(plan)
      if (planId === "standard" || planId === "premium" || planId === "agency") {
        acc[planId] = plan.defaultPrice.id
      }
      return acc
    },
    {} as Record<string, string>,
  )

  // Removed separate pricing fetch - now using catalog from useBilling() (matches working subscription flow)

  // Ensure Flowglad billing is refreshed on mount before any logic runs
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_USE_FLOWGLAD === "true" && reload) {
      void reload()
    }
  }, [reload])

  useEffect(() => {
    // Check if there's a pending agent type in sessionStorage
    const storedAgentType = sessionStorage.getItem("pendingAgentType")
    if (
      storedAgentType === "twitter" ||
      storedAgentType === "linkedin" ||
      storedAgentType === "reddit"
    ) {
      setPendingAgentType(storedAgentType)
    }
    if (reload) {
      reload()
    }
  }, [])

  // Wait for billing to load
  if (!loaded) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="text-muted-foreground h-8 w-8 animate-spin" />
        <p className="text-muted-foreground ml-3">Loading billing information...</p>
      </div>
    )
  }

  console.log("Billing loaded!", { catalog, subscriptions })

  async function ensureCheckoutAvailable(maxTries = 3, delayMs = 200, reload: () => Promise<void>) {
    for (let i = 0; i < maxTries; i++) {
      console.log("ensureCheckoutAvailable try", i)
      if (createCheckoutSession) return
      await reload()
      await new Promise((r) => setTimeout(r, delayMs)) // let context re-render
      delayMs *= 2
    }
    throw new Error("Flowglad billing not ready")
  }

  const handleTrialCheckout = async (planType: "standard" | "premium" | "agency") => {
    try {
      setIsLoading(planType)
      // Clear the pending agent type from sessionStorage after successful checkout
      if (pendingAgentType) {
        sessionStorage.removeItem("pendingAgentType")
      }
      console.log("checkout pendingAgentType", pendingAgentType)

      if (!createCheckoutSession) throw new Error("createCheckoutSession is not available")

      // Find the product from filtered plans (already filtered by billing interval)
      const plan = plans.find((p) => p.id === planType)
      if (!plan) {
        throw new Error(`Plan not found for plan type: ${planType}`)
      }

      // Check trial eligibility based on plan's trial period
      const hasTrialPeriod = plan.trialPeriodDays && shouldUseTrial

      const successUrl = hasTrialPeriod
        ? pendingAgentType
          ? `${window.location.origin}/dashboard/overview?trial=success&createAgent=${pendingAgentType}&plan=${planType}`
          : `${window.location.origin}/dashboard/overview?trial=success&plan=${planType}`
        : pendingAgentType
          ? `${window.location.origin}/dashboard/overview?checkout=success&createAgent=${pendingAgentType}&plan=${planType}`
          : `${window.location.origin}/dashboard/overview?checkout=success&plan=${planType}`
      const cancelUrl = `${window.location.origin}/dashboard/agents/checkout-new?error=cancel`

      // Use autoRedirect: true to match subscription flow behavior
      createCheckoutSession({
        priceId: plan.priceId,
        quantity: 1,
        successUrl,
        cancelUrl,
        autoRedirect: true,
        type: "product",
        outputMetadata: { plan: planType, billingInterval },
      })
    } catch (error) {
      console.log("error in handleTrialCheckout", error)
      toast({
        title: "Failed to start checkout",
        description: "Please try again later",
        variant: "destructive",
      })
    } finally {
      setIsLoading(null)
    }
  }

  return (
    <div className="w-full space-y-6 px-4">
      <div className="text-center">
        <h2 className="text-xl font-bold sm:text-2xl md:text-3xl">Choose Your Plan</h2>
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

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {plans.map((plan) => (
          <Card
            key={plan.id}
            className={cn(
              "relative flex flex-col transition-all hover:shadow-lg",
              selectedPlan === plan.id && "ring-primary ring-2",
            )}
            onClick={() => setSelectedPlan(plan.id as "standard" | "premium" | "agency")}
          >
            {plan.badge && (
              <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 transform">
                {plan.badge}
              </Badge>
            )}

            <CardHeader className="space-y-4 p-4 sm:p-5 lg:p-6">
              <div className="flex-1 space-y-2">
                <CardTitle className="text-lg sm:text-xl lg:text-2xl">{plan.name}</CardTitle>
                <CardDescription className="text-xs sm:text-sm lg:text-base">
                  {plan.description}
                </CardDescription>
              </div>
              <div className="pt-2">
                <div className="text-2xl font-bold sm:text-3xl lg:text-4xl">{plan.price}</div>
                <div className="text-muted-foreground text-xs sm:text-sm lg:text-base">
                  /{getPriceSuffix(plan.id)}
                </div>
              </div>
            </CardHeader>

            <CardContent className="flex flex-1 flex-col space-y-3 px-4 pt-0 pb-4 sm:space-y-4 sm:px-5 sm:pb-5 lg:px-6">
              <div className="space-y-2">
                {plan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    {feature.included ? (
                      <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-green-500 sm:h-5 sm:w-5" />
                    ) : (
                      <X className="text-muted-foreground mt-0.5 h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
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

              <div className="mt-auto pt-4">
                <Button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTrialCheckout(plan.id as "standard" | "premium" | "agency")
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
                  ) : shouldUseTrial ? (
                    <>
                      {plan.trialPeriodDays
                        ? `Start ${plan.trialPeriodDays}-Day Free Trial`
                        : "Purchase"}
                    </>
                  ) : (
                    "Subscribe Now"
                  )}
                </Button>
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
              <Brain className="text-primary mt-0.5 h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
              <div className="min-w-0">
                <p className="text-sm font-medium sm:text-base">Digital Twin Technology</p>
                <p className="text-muted-foreground text-xs leading-relaxed sm:text-sm">
                  Proprietary reinforcement learning that creates your authentic AI persona
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2 sm:gap-3">
              <Sparkles className="text-primary mt-0.5 h-4 w-4 shrink-0 sm:h-5 sm:w-5" />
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
