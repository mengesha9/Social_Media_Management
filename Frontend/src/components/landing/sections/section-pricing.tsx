"use client"

import React from "react"
import PricingCard from "./ui/pricing-card"
import Header from "../ui/header"
import { useRouter } from "next/navigation"

export type PricingCardProps = {
  type: "basic" | "growth" | "enterprise"
  isPopular?: boolean
  header: {
    title: string
    description: string
  }
  cost: {
    available: boolean
    amount?: string
    subAmount?: number
    subAmountText?: string
    per?: string
    billed?: string
  }
  button: {
    text: string
    onClick: () => void
  }
  featuresHeader: string
  features: {
    content: string
    available?: boolean
    amount?: string
  }[]
}

const SectionPricing = () => {
  const router = useRouter()

  const pricing: PricingCardProps[] = [
    {
      type: "basic",
      isPopular: false,
      header: {
        title: "Basic",
        description: "To test the power of agents",
      },
      cost: {
        available: true,
        amount: "50",
        subAmountText: "$17/hour when your agent is running",
        billed: "monthly",
      },
      button: {
        text: "Get Started",
        onClick: () => {
          router.push("/accounts/sign-up")
        },
      },
      featuresHeader: "Features in Basic:",
      features: [
        {
          content: "Deploy one agent",
          available: true,
        },
        {
          content: "Capped at 40 hours per week",
          available: true,
        },
        {
          content: "Free integration onboarding",
          available: true,
        },
        {
          content: "Any platform of your choice",
          available: true,
        },
        {
          content: "Freaky fast support",
          available: true,
        },
      ],
    },
    {
      type: "growth",
      isPopular: true,
      header: {
        title: "Growth",
        description: "For teams ready to unlock the power of agents",
      },
      cost: {
        available: true,
        amount: "2,000",
        subAmountText: "$750 for each additional agent",
        per: "agent",
        billed: "monthly",
      },
      button: {
        text: "Get Started",
        onClick: () => {
          router.push("/accounts/sign-up")
        },
      },
      featuresHeader: "Features in Growth:",
      features: [
        {
          content: "Deploy unlimited agents",
          available: true,
        },
        {
          content: "24/7 uncapped usage",
          available: true,
        },
        {
          content: "Advanced analytics",
          available: true,
        },
        {
          content: "Lead generation",
          available: true,
        },
        {
          content: "Free integration onboarding",
          available: true,
        },
        {
          content: "Slack Connect priority support",
          available: true,
        },
      ],
    },
    {
      type: "enterprise",
      isPopular: false,
      header: {
        title: "Enterprise",
        description: "For large-scale teams with custom needs",
      },
      cost: {
        available: false,
        amount: "Custom",
        subAmountText: "Custom solutions for your team",
        per: "bundle",
        billed: "quarterly",
      },
      button: {
        text: "Request a Quote",
        onClick: () => {
          window.open("https://cal.com/team/squib/enterprise-inquiry", "_blank")
        },
      },
      featuresHeader: "Everything in Growth plus:",
      features: [
        {
          content: "Agent swarms",
          available: true,
        },
        {
          content: "Competitor intelligence",
          available: true,
        },
        {
          content: "Trend analysis",
          available: true,
        },
        {
          content: "SSO login",
          available: true,
        },
        {
          content: "Dedicated account manager",
          available: true,
        },
      ],
    },
  ]

  return (
    <div className="bg-[#FAFAFF] overflow-hidden relative">
      <div id="pricing" className="absolute -top-20 left-0 w-10 h-10 z-50" />

      {/* Dotted background pattern */}
      <div
        className="absolute top-0 left-0 w-full h-[40%] opacity-20 pointer-events-none"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='24' height='24' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='12' cy='12' r='2' fill='rgba(100, 100, 100, 0.6)'/%3E%3C/svg%3E")`,
          backgroundSize: "24px 24px",
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,0) 100%)",
        }}
      />

      {/* Simple background gradient */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-1/2 left-1/2 w-96 h-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9153c5] blur-[180px] opacity-40"></div>
      </div>

      <div className="w-full py-10 md:py-20 relative z-10">
        <div className="flex flex-col gap-16 w-full max-w-screen-xl mx-auto px-4">
          <Header
            title="Plans and pricing"
            subtitle="Choose the plan that's right for you"
            size="xl"
            mode="default"
          />
          <div className="relative w-full max-w-screen-xl mx-auto">
            <div className="flex flex-col lg:flex-row gap-12 lg:gap-6 w-full">
              {pricing.map((item, index) => (
                <div
                  key={index}
                  className={`flex-1 ${item.isPopular ? "lg:scale-105 lg:z-10" : ""}`}
                >
                  <PricingCard {...item} onClick={item.button.onClick} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SectionPricing
