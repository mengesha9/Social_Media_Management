"use client"

import React from "react"
import PricingCard from "./ui/card-pricing"
import Header from "./header/header"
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
    <div
      id="pricing"
      className="bg-background-secondary relative scroll-mt-20 overflow-hidden"
    >
      {/* <div id="pricing" className="absolute -top-20 left-0 z-50 h-10 w-10" /> */}

      {/* Dotted background pattern */}
      <div
        className="pointer-events-none absolute top-0 left-0 h-[40%] w-full opacity-20"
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
        <div className="bg-primary absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full opacity-40 blur-[180px]"></div>
      </div>

      <div className="relative z-10 w-full py-10 md:py-20">
        <div className="mx-auto flex w-full max-w-screen-xl flex-col gap-16 px-4">
          <Header
            title="Plans and pricing"
            subtitle="Choose the plan that's right for you"
            size="xl"
            mode="default"
          />
          <div className="relative mx-auto w-full max-w-screen-xl">
            <div className="flex w-full flex-col gap-12 lg:flex-row lg:gap-6">
              {pricing.map((item, index) => (
                <div
                  key={index}
                  className={`flex-1 ${
                    item.isPopular ? "lg:z-10 lg:scale-105" : ""
                  }`}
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
