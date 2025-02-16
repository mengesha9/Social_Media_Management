"use client"

import React from "react"
import PricingCard from "./ui/pricing-card"
import Header from "../ui/header"
import { Marquee } from "@/components/ui/marquee"
import Image from "next/image"
import Button from "../ui/button"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import RadialAnimation from "./ui/animation/radial-animation"
import { motion } from "motion/react"

export type PricingCardProps = {
  type: "basic" | "growth" | "enterprise"
  isPopular?: boolean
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
      amount: 17,
      per: "hour",
      billed: "hourly",
    },
    button: {
      text: "Get Started",
      onClick: () => {},
    },
    features: [
      {
        content: "Team members",
        amount: "10",
      },
      {
        content: "Advanced analytics",
        available: true,
      },
      {
        content: "24/7 email support",
        available: true,
      },
      {
        content: "API access",
        available: true,
      },
      {
        content: "Custom integrations",
        available: true,
      },
      {
        content: "Enterprise features",
        available: true,
      },
    ],
  },
  {
    type: "growth",
    header: {
      title: "Growth",
      description: "For small teams scaling up",
    },
    cost: {
      available: true,
      amount: 2000,
      per: "agent",
      billed: "monthly",
    },
    button: {
      text: "Get Started",
      onClick: () => {},
    },
    features: [
      {
        content: "Team members",
        amount: "20",
      },
      {
        content: "Advanced analytics",
        available: true,
      },
      {
        content: "24/7 email support",
        available: true,
      },
      {
        content: "API access",
        available: true,
      },
      {
        content: "Custom integrations",
        available: true,
      },
      {
        content: "Enterprise features",
        available: true,
      },
    ],
  },
  {
    type: "enterprise",
    header: {
      title: "Enterprise",
      description: "Custom solutions for large needs",
    },
    cost: {
      available: false,
      amount: 10,
      per: "bundle",
      billed: "quarterly",
    },
    button: {
      text: "Contact Sales",
      onClick: () => {},
    },
    features: [
      {
        content: "Team members",
        amount: "Unlimited",
      },
      {
        content: "Advanced analytics",
        available: true,
      },
      {
        content: "24/7 priority support",
        available: true,
      },
      {
        content: "Unlimited API access",
        available: true,
      },
      {
        content: "Custom integrations",
        available: true,
      },
      {
        content: "Enterprise features",
        available: true,
      },
    ],
  },
]

const SectionPricing = () => {
  // const handlePlanClick = (type: PricingCardProps["type"]) => {
  //   console.log("Selected plan:", type)
  // }

  return (
    <div className="bg-[rgb(12,3,42)] overflow-hidden relative">
      <div id="pricing" className="absolute -top-20 left-0 w-10 h-10 z-50" />
      <div className="w-full py-16 pb-10">
        <div className="flex flex-col gap-8 sm:gap-16 w-full max-w-screen-xl mx-auto px-4">
          <Header
            title="Plans and pricing"
            subtitle="We've tested 400+ agents. We know which ones actually work."
            size="xl"
            mode="white"
          />
          <div className="relative flex flex-col gap-12 w-full rounded-lg max-w-screen-xl mx-auto p-0 sm:p-4 bg-transparent sm:bg-[#1F173B]/40 sm:border border-[#554F6A]/30 z-10">
            <div className="flex flex-col lg:flex-row gap-4 w-full">
              {pricing.map((item, index) => (
                <motion.div
                  key={index}
                  initial={{ scale: 1 }}
                  whileInView={{
                    scale: item.type === "growth" ? [1, 1.03, 1] : 1,
                  }}
                  transition={{ duration: 1, delay: index * 0.2 }}
                  className="flex-1"
                >
                  <PricingCard {...item} onClick={() => {}} />
                </motion.div>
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
            Build your AI team now
          </h1>
          <Image
            src="/branding/external/landing/icons/stars.svg"
            alt="Logo"
            width={64}
            height={64}
            className="object-contain mt-4 mb-2"
          />
        </Marquee>
        <div className="absolute bottom-[48px] left-0 w-full z-10">
          <div className="max-w-screen-xl mx-auto flex justify-center px-12">
            <Button
              variant="black"
              size="lg"
              action="button"
              icon={ArrowRightIcon}
              className="gap-3 bg-gradient-to-t from-[rgba(137,108,255,0.8)] to-[rgba(243,238,255,0.02)] hover:bg-gradient-to-t hover:from-[rgba(137,108,255,0.6)] hover:to-[rgba(243,238,255,0.02)] border-white/40"
            >
              Get Started
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

export default SectionPricing
