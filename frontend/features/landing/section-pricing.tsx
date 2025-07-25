"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { CheckCircle, X, Sparkles, Zap, Image, Calendar, Users, Brain, Building, Shield, Palette, HeadphonesIcon } from "lucide-react"
import { cn } from "@/utils/ui/utils"
import { motion } from "motion/react"
import { useRouter } from "next/navigation"

const SectionPricing = () => {
  const router = useRouter()
  const [billingInterval, setBillingInterval] = useState<"monthly" | "yearly">("monthly")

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
        { text: "Run 1 agent at a time", included: true, icon: Zap },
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
        { text: "Run 1 agent (add more $350/ea)", included: true, icon: Zap },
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
      description: "Custom solution with white label and enterprise features",
      features: [
        { text: "Everything in Pro", included: true, icon: Sparkles },
        { text: "Unlimited Platforms", included: true, icon: Zap },
        { text: "Uncapped Agents", included: true, icon: Users },
        { text: "Admin Dashboard", included: true, icon: Shield },
        { text: "White Labeling", included: true, icon: Palette },
        { text: "Priority Support", included: true, icon: HeadphonesIcon },
        { text: "Custom Integrations", included: true, icon: Building },
        { text: "Dedicated Account Manager", included: true, icon: Users },
        { text: "SLA Guarantees", included: true, icon: Shield },
      ],
    },
  ]

  return (
    <section className="relative z-10 mx-auto w-full max-w-7xl scroll-mt-20 px-4 py-12 sm:py-24 md:py-24">
      <div className="mb-8 px-0 text-left sm:px-6 sm:text-center">
        <p className="text-primary mb-2 pb-2 text-left font-medium sm:pb-0 sm:text-center">
          Transparent Pricing
        </p>
        <h2 className="text-foreground pb-3 text-3xl font-bold tracking-tight sm:pb-2 sm:text-4xl">
          Start Free, Scale As You Grow
        </h2>
        <p className="text-muted-foreground mx-auto mt-3 mb-12 max-w-2xl text-lg">
          No credit card required. Try your digital twin free, then choose the plan that fits your goals.
        </p>
      </div>

      <div className="flex justify-center mb-12">
        <div className="inline-flex rounded-lg bg-muted p-1">
          <button
            onClick={() => setBillingInterval("monthly")}
            className={cn(
              "px-6 py-2 rounded-md text-sm font-medium transition-all cursor-pointer",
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
              "px-6 py-2 rounded-md text-sm font-medium transition-all cursor-pointer",
              billingInterval === "yearly"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Yearly
            <Badge variant="secondary" className="ml-2 -my-1">Save 20%</Badge>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {plans.map((plan, index) => (
          <motion.div
            key={plan.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
          >
            <Card
              className={cn(
                "relative h-full transition-all hover:shadow-xl",
                plan.id === "pro" && "border-primary scale-105",
                plan.id === "agency" && "border-gradient-to-r from-purple-500 to-pink-500"
              )}
            >
              {plan.badge && (
                <Badge 
                  className={cn(
                    "absolute -top-3 left-1/2 -translate-x-1/2 transform",
                    plan.id === "pro" && "bg-primary"
                  )}
                >
                  {plan.badge}
                </Badge>
              )}
              
              <CardHeader className="p-6">
                <CardTitle className="text-2xl">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
                <div className="mt-4">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  {plan.id !== "agency" && (
                    <span className="text-muted-foreground">/{billingInterval === "monthly" ? "month" : "year"}</span>
                  )}
                  {billingInterval === "yearly" && plan.id !== "agency" && (
                    <div className="text-sm text-muted-foreground mt-1">
                      <span className="line-through">{plan.monthlyPrice} × 12</span>
                      <span className="text-green-600 ml-2">Save $600/year</span>
                    </div>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4 px-6 pt-0 pb-6">
                <div className="space-y-3">
                  {plan.features.map((feature, idx) => (
                    <div key={idx} className="flex items-center gap-3">
                      {feature.included ? (
                        <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                      ) : (
                        <X className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                      )}
                      <span className={cn(
                        "text-sm",
                        !feature.included && "text-muted-foreground"
                      )}>
                        {feature.text}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-4">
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
                      onClick={() => router.push("/accounts/sign-up")}
                      className="w-full"
                      size="lg"
                      variant={plan.id === "pro" ? "primary" : "outline"}
                    >
                      Start 3-Day Free Trial
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      <div className="mt-16 rounded-lg bg-muted/50 p-8">
        <h3 className="mb-6 text-center text-lg font-semibold">What Makes Squib Different</h3>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="flex items-start gap-3">
            <Brain className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">True Digital Twin</p>
              <p className="text-sm text-muted-foreground">
                Not just another AI tool - your twin learns and sounds exactly like you
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">No Credit Card to Start</p>
              <p className="text-sm text-muted-foreground">
                Create and chat with your twin free. Upgrade when you're ready to deploy
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Zap className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium">Deploy in Minutes</p>
              <p className="text-sm text-muted-foreground">
                From sign-up to active agent in under 10 minutes. No technical skills needed
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

export default SectionPricing