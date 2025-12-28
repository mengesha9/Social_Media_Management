"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { UserInfo } from "@/types/user"
import { toast } from "@/utils/toast"
import { cn } from "@/utils/ui/utils"
import { PricingModelDetailsRecord } from "@flowglad/node/resources/shared"
import { useBilling } from "@flowglad/react"
import { Brain, CheckCircle, Image, InfoIcon, Loader2, Sparkles, X } from "lucide-react"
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

  const { catalog, subscriptions, createCheckoutSession, loaded, reload } = useBilling()
  const [isLoading, setIsLoading] = useState<"standard" | "premium" | "agency" | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<"standard" | "premium" | "agency">(
    planFromUrl || "premium",
  )
  const [pendingAgentType, setPendingAgentType] = useState<"twitter" | "linkedin" | "reddit">()
  const billingInterval = "monthly"

  // Use catalog from useBilling() instead of separate pricing fetch (matches working subscription flow)
  const filteredPlans: PricingModelDetailsRecord.Product[] =
    catalog?.products?.filter(
      (plan: PricingModelDetailsRecord.Product) =>
        plan.defaultPrice.unitPrice > 0 && !plan.name.includes("(no trial)"),
    ) || []

  const noTrialPlans: PricingModelDetailsRecord.Product[] =
    catalog?.products?.filter(
      (plan: PricingModelDetailsRecord.Product) =>
        plan.defaultPrice.unitPrice > 0 && plan.name.includes("(no trial)"),
    ) || []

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
  const stringifyPrice = (price: number) => {
    return "$" + (price / 100).toFixed(2).toString()
  }
  const capitalize = (str: string) => {
    return str.replace(
      /\w\S*/g,
      (txt) => txt.charAt(0).toUpperCase() + txt.substring(1).toLowerCase(),
    )
  }
  const plans: Plan[] = filteredPlans
    .map(
      (plan: PricingModelDetailsRecord.Product): Plan => ({
        id: getPlanId(plan) || "",
        priceId: plan.defaultPrice.id,
        name: capitalize(plan.name),
        price: stringifyPrice(plan.defaultPrice.unitPrice),
        trialPeriodDays: plan.defaultPrice.trialPeriodDays ?? undefined,
        description: plan.description || "",
        features: plan.features.map((feature: any) => ({
          text: feature.name,
          included: true,
          icon: Image,
        })),
      }),
    )
    .filter((plan, index, self) => {
      // Deduplicate plans by keeping only the first occurrence of each plan ID
      return index === self.findIndex((p) => p.id === plan.id && p.id !== "")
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

      // Find the product from catalog using exact productId (matching working subscription flow)
      const productId = PLAN_PRODUCT_IDS[planType]
      const product = catalog?.products?.find((p) => p.id === productId)
      if (!product) {
        throw new Error(`Product not found for plan type: ${planType} (productId: ${productId})`)
      }

      // Use the same product regardless of trial eligibility (Flowglad handles trial logic)
      // This matches the working subscription flow exactly
      const hasTrialPeriod = product.defaultPrice.trialPeriodDays && shouldUseTrial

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
        priceId: product.defaultPrice.id,
        quantity: 1,
        successUrl,
        cancelUrl,
        autoRedirect: true,
        type: "product",
        outputMetadata: { plan: planType },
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
            onClick={() => setSelectedPlan(plan.id as "standard" | "premium" | "agency")}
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
                              <CheckCircle className="mt-0.5 h-3 w-3 shrink-0 text-green-500" />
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
                {/* {billingInterval === "yearly" && plan.id !== "agency" && (
                  <div className="text-xs sm:text-sm text-muted-foreground mt-1">
                    <span className="line-through">{plan.monthlyPrice} × 12</span>
                    <span className="text-green-600 ml-1 sm:ml-2 block sm:inline">Save $600/year</span>
                  </div>
                )} */}
              </div>
            </CardHeader>

            <CardContent className="space-y-3 px-4 pt-0 pb-4 sm:space-y-4 sm:px-5 sm:pb-5 lg:px-6">
              <div className="space-y-2">
                {plan.features.map((feature, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    {feature.included ? (
                      <CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-500 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
                    ) : (
                      <X className="text-muted-foreground mt-0.5 h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 lg:h-5 lg:w-5" />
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
                <Button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleTrialCheckout(plan.id as "standard" | "premium" | "agency")
                  }}
                  disabled={isLoading !== null}
                  className="w-full"
                  size="default"
                  variant={plan.id === "premium" ? "primary" : "outline"}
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
