"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/utils/ui/utils"
import { User } from "@supabase/supabase-js"
import { Brain, CheckCircle, Shield, Sparkles, X } from "lucide-react"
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

export default function SectionPricing() {
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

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

  const handleSignup = (planType: "starter" | "fullaccess") => {
    // If user is logged in, redirect to checkout page
    if (user) {
      // Map plan types: starter -> standard, fullaccess -> premium
      const checkoutPlanType = planType === "starter" ? "standard" : "premium"
      router.push(`/dashboard/agents/checkout-new?plan=${checkoutPlanType}`)
    } else {
      // Not logged in, go to signup
      router.push(`/accounts/sign-up?plan=${planType}&billing=monthly`)
    }
  }

  const plans: Plan[] = [
    {
      id: "starter",
      name: "Starter Agent",
      price: "$75.00",
      priceSuffix: "per agent per month",
      description: "For individuals focused on engagement only",
      features: [
        { text: "Engagement only agent", included: true },
        { text: "Replies and interactions only", included: true },
        { text: "One platform", included: true },
        { text: "No content creation", included: false },
        { text: "No scheduling", included: false },
      ],
    },
    {
      id: "fullaccess",
      name: "Full Access Agent",
      price: "$100.00",
      priceSuffix: "per agent per month",
      description: "Best for individuals managing one brand",
      features: [
        { text: "One full access agent", included: true },
        { text: "Content creation and scheduling", included: true },
        { text: "Engagement and replies", included: true },
        { text: "Persona training and customization", included: true },
        { text: "LinkedIn or X per agent", included: true },
        { text: "Standard support", included: true },
      ],
    },
    {
      id: "agency",
      name: "Agency",
      price: "Starting at $399",
      priceSuffix: "per month",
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
    },
  ]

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
