"use client"

import Image from "next/image"
import React from "react"
import Header from "../ui/header"
import Logo from "@/components/interface/logo/logo"
import { MagicCard } from "@/components/ui/magic-card"
import { cn } from "@/lib/utils"
import { motion } from "motion/react"

const teamIcons = [
  {
    src: "/branding/external/landing/team/life-buoy.svg",
    alt: "Life Buoy",
    priority: false,
  },
  {
    src: "/branding/external/landing/team/facebook.svg",
    alt: "Facebook",
    priority: true,
  },
  {
    src: "/branding/external/landing/team/slack.svg",
    alt: "Slack",
    priority: true,
  },
  {
    src: "/branding/external/landing/team/linkedin.svg",
    alt: "LinkedIn",
    priority: true,
  },
  {
    src: "/branding/external/landing/team/coins.svg",
    alt: "Coins",
    priority: false,
  },
  {
    src: "/branding/external/landing/team/telegram.svg",
    alt: "Telegram",
    priority: true,
  },
  {
    src: "/branding/external/landing/team/x.svg",
    alt: "X",
    priority: true,
  },
  {
    src: "/branding/external/landing/team/pie-chart.svg",
    alt: "Pie Chart",
    priority: false,
  },
]

const content = [
  {
    title: "Recruitment and Payroll",
    description: "Automate interviews and Simplify payroll processing ",
  },
  {
    title: "Sales",
    description: "Generate leads, deliver insights, and close deals faster.",
  },
  {
    title: "Marketing",
    description: "Boost brand awareness, manage campaigns, and analyze trends.",
  },
  {
    title: "Support",
    description: "Deliver 24/7 customer support and seamless interactions.",
  },
]

const SectionTeam = () => {
  return (
    <div className="relative hidden lg:flex flex-col gap-8 sm:gap-12 items-start sm:items-center w-full max-w-screen-md sm:mx-auto px-4 z-10 py-12">
      <Header
        title="Meet your AI team"
        subtitle="Save Time. Cut Costs. Get Results!"
        size="xl"
      />
      <div className="hidden md:flex flex-row gap-12 justify-center lg:gap-8 w-full lg:justify-between">
        {teamIcons.map((icon, index) => (
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: index * 0.1 + 0.5 }}
            key={index}
          >
            <Image
              src={icon.src}
              alt={icon.alt}
              width={32}
              height={32}
              className={cn(
                "cursor-default hover:scale-125 transition-all duration-500",
                !icon.priority && "hidden md:block"
              )}
            />
          </motion.div>
        ))}
      </div>
      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-16 w-full sm:px-6">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.5 }}
            key={index}
          >
            <MagicCard
              className="flex flex-col gap-1 pr-8 bg-white p-4 sm:p-6 cursor-default"
              gradientColor="rgba(109, 27, 176, 0.1)"
              gradientFrom="rgba(109, 27, 176, 0.6)"
              gradientTo="rgba(109, 27, 176, 0.2)"
            >
              <h6 className="text-md font-medium text-gray-950">
                {item.title}
              </h6>
              <p className="text-sm text-gray-600">{item.description}</p>
            </MagicCard>
          </motion.div>
        ))}
        <motion.div
          initial={{ opacity: 1, scale: 1.2, translateY: -50, translateX: 65 }}
          whileInView={{
            opacity: 1,
            scale: 1,
            translateY: -50,
            translateX: 65,
          }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="hidden sm:block absolute top-1/2 right-1/2 -translate-y-1/2 z-10 hover:scale-105 transition-all duration-500"
        >
          <div className="flex flex-row justify-center items-center p-8 bg-white border border-gray-100 rounded-full shadow-md">
            <Logo type="general" size="sm" className="rounded-lg" />
          </div>
          <div className="absolute top-1/2 right-1/2 translate-x-1/2 -translate-y-1/2 h-40 w-40 flex justify-center items-center p-4 border border-gray-50 bg-white/10 rounded-full" />
        </motion.div>
      </div>
    </div>
  )
}

export default SectionTeam
