"use client"

import Image from "next/image"
import React from "react"
import Header from "../ui/header"
import { MagicCard } from "@/components/ui/magic-card"
import { cn } from "@/lib/utils"
import { motion } from "motion/react"

const teamIcons = [
  {
    src: "/branding/external/landing/team/x.svg",
    alt: "Twitter",
    active: true,
    status: "active",
  },
  {
    src: "/branding/external/landing/team/linkedin.svg",
    alt: "LinkedIn",
    active: false,
    status: "in-progress",
  },
  {
    src: "/branding/external/landing/team/facebook.svg",
    alt: "Facebook",
    active: false,
    status: "upcoming",
  },
  {
    src: "/branding/external/landing/team/instagram.svg",
    alt: "Instagram",
    active: false,
    status: "upcoming",
  },
  {
    src: "/branding/external/landing/team/discord.svg",
    alt: "Discord",
    active: false,
    status: "upcoming",
  },
]

const content = [
  {
    title: "Social Media",
    description:
      "Agents that autonomously post, comment, and manage interactions on social platforms, building brand presence and audience engagement",
  },
  {
    title: "Lead Generation",
    description:
      "Funnel key customer data from social media to your sales team, accelerating prospecting, optimizing outreach, and driving higher conversion rates",
  },
  {
    title: "Clone Your Brand",
    description:
      "Easily clone yourself and your brand's voice, style, and tone while incorporating industry-specific knowledge for automated brand growth",
  },
  {
    title: "Competitor Intelligence",
    description:
      "Instantly analyze competitor social media strategies, track trending content, and uncover posting patterns to stay ahead of the curve",
  },
]

const SectionCoreFunctions = () => {
  return (
    <div className="relative hidden sm:flex flex-col gap-8 sm:gap-12 items-start sm:items-center w-full max-w-screen-md sm:mx-auto px-4 z-10 lg:pb-24">
      <Header
        title="Core Functions"
        subtitle="Meet the new age of brand management"
        size="xl"
      />
      <div className="hidden md:flex w-full items-center justify-center">
        <div className="flex items-center justify-center space-x-3">
          {teamIcons.map((icon, index) => (
            <React.Fragment key={index}>
              {/* Icon */}
              <div className="flex flex-col items-center relative">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className={cn(
                    "flex items-center justify-center rounded-full p-2 z-10 relative",
                    icon.active
                      ? "bg-gradient-to-r from-purple-700 to-purple-500 shadow-md"
                      : icon.status === "in-progress"
                        ? "bg-gray-100 relative"
                        : "bg-gray-100"
                  )}
                >
                  {icon.status === "in-progress" && (
                    <div className="absolute top-0 right-0 w-1/2 h-1/2 rounded-tr-full overflow-hidden">
                      <div className="absolute top-0 right-0 w-[200%] h-[200%] rounded-full border-2 border-dashed border-purple-500 animate-pulse"></div>
                    </div>
                  )}
                  <div
                    className={cn(
                      "flex items-center justify-center rounded-full p-2 bg-white"
                    )}
                  >
                    <Image
                      src={icon.src}
                      alt={icon.alt}
                      width={24}
                      height={24}
                      className={cn(
                        "transition-all duration-300",
                        !icon.active && "opacity-50"
                      )}
                    />
                  </div>
                </motion.div>

                {/* Label below icon */}
                <span
                  className={cn(
                    "absolute -bottom-6 text-xs whitespace-nowrap",
                    icon.active
                      ? "font-medium text-purple-700"
                      : "text-gray-500"
                  )}
                >
                  {icon.alt}
                </span>
              </div>

              {/* Connector Line */}
              {index < teamIcons.length - 1 && (
                <div className="flex flex-col items-center">
                  {!icon.active && icon.status === "upcoming" && (
                    <span className="text-[9px] text-gray-400 font-medium mb-1">
                      Coming Soon
                    </span>
                  )}
                  <div
                    className={cn(
                      "w-10 h-[2px]",
                      icon.active ? "bg-purple-700" : "bg-gray-300"
                    )}
                  />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="relative grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-16 w-full sm:px-6 mt-8">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.5 }}
            key={index}
          >
            <MagicCard
              className="flex flex-col gap-1 pr-8 bg-white p-4 sm:p-6 cursor-default"
              gradientColor="rgba(109, 27, 176, 0.02)"
              gradientFrom="rgba(109, 27, 176, 1)"
              gradientTo="rgba(255, 165, 0, 0.2)"
              gradientSize={300}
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
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.5 }}
          className="hidden sm:block absolute top-1/2 right-1/2 -translate-y-1/2 z-10 hover:scale-105 transition-all duration-500"
        >
          <div className="flex flex-row justify-center items-center p-8 bg-white border border-gray-100 rounded-full shadow-md">
            <Image
              src="/branding/internal/squib.svg"
              alt="Logo"
              width={64}
              height={64}
              priority
              className="rounded-md"
            />
          </div>
          <div className="absolute top-1/2 right-1/2 translate-x-1/2 -translate-y-1/2 h-40 w-40 flex justify-center items-center p-4 border border-gray-50 bg-white/10 rounded-full" />
        </motion.div>
      </div>
    </div>
  )
}

export default SectionCoreFunctions
