"use client"

import React from "react"
import PricingCard from "./ui/pricing-card"
import Header from "../ui/header"
import { Marquee } from "@/components/ui/marquee"
import Image from "next/image"
import RadialAnimation from "./ui/animation/radial-animation"
import { useRouter } from "next/navigation"

export type PricingCardProps = {
  type: "basic" | "growth" | "enterprise"
  isPopular?: boolean
  onAction?: () => void
  header: {
    title: string
    description: string
  }
  cost: {
    available: boolean
    amount?: number
    per?: string
    billed?: string
  }
  button: {
    text: string
    onClick: () => void
  }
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
      onAction: () => {
        router.push("/accounts/sign-up")
      },
      header: {
        title: "Basic",
        description: "To test the power of agents",
      },
      cost: {
        available: true,
        amount: 17,
        per: "hour",
        billed: "hourly",
      },
      button: {
        text: "Get Started",
        onClick: () => {
          router.push("/accounts/sign-up")
        },
      },
      features: [
        {
          content: "Access to one agent",
          available: true,
        },
        {
          content: "Any platform of your choice",
          available: true,
        },
        {
          content: "Capped at 40 hours per week",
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
        description: "For small-to-medium teams scaling up",
      },
      cost: {
        available: true,
        amount: 2000,
        per: "agent",
        billed: "monthly",
      },
      button: {
        text: "Get Started",
        onClick: () => {
          router.push("/accounts/sign-up")
        },
      },
      features: [
        {
          content: "Access to one agent",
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
        amount: 10,
        per: "bundle",
        billed: "quarterly",
      },
      button: {
        text: "Request a quote",
        onClick: () => {
          router.push("/contact")
        },
      },
      features: [
        {
          content: "As many agents as needed",
          available: true,
        },
        {
          content: "24/7 uncapped usage",
          available: true,
        },
        {
          content: "SSO login",
          available: true,
        },
        {
          content: "Enterprise level analytics",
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
    <div className="bg-[rgb(12,3,42)] overflow-hidden relative">
      <div id="pricing" className="absolute -top-20 left-0 w-10 h-10 z-50" />
      <div className="w-full py-16 pb-10">
        <div className="flex flex-col gap-8 sm:gap-16 w-full max-w-screen-xl mx-auto px-4">
          <Header
            title="Plans and pricing"
            subtitle="Choose the plan that's right for you"
            size="xl"
            mode="white"
          />
          <div className="relative flex flex-col gap-12 w-full rounded-lg max-w-screen-xl mx-auto p-0 sm:p-4 bg-transparent sm:bg-[#1F173B]/40 sm:border border-[#554F6A]/30 z-10">
            <div className="flex flex-col lg:flex-row gap-4 w-full">
              {pricing.map((item, index) => (
                <div key={index} className="flex-1">
                  <PricingCard {...item} onClick={() => {}} />
                </div>
              ))}
            </div>
            <div className="absolute top-[100%] left-0 w-full h-full">
              <RadialAnimation />
            </div>
          </div>
        </div>
      </div>
      <div className="w-full py-32 relative">
        <Marquee className="[--duration:10s]">
          <h1 className="text-white text-7xl font-bold whitespace-nowrap">
            Build your agents now
          </h1>
          <Image
            src="/branding/external/landing/icons/stars.svg"
            alt="Logo"
            width={64}
            height={64}
            className="object-contain mt-4 mb-2"
          />
          <span className="w-6" />
        </Marquee>
      </div>
    </div>
  )
}

export default SectionPricing
