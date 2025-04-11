"use client"

import Image from "next/image"
import React from "react"
import { cn } from "@/utils/ui/utils"
import { motion } from "motion/react"
import Header from "./header/header"
import { MagicCard } from "./ui/magic-card"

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
    <div className="relative z-10 hidden w-full max-w-screen-md flex-col items-start gap-8 px-4 sm:mx-auto sm:flex sm:items-center sm:gap-12 lg:pb-24">
      <Header
        title="Core Functions"
        subtitle="Meet the new age of brand management"
        size="xl"
      />
      <div className="hidden w-full items-center justify-center md:flex">
        <div className="flex items-center justify-center space-x-3">
          {teamIcons.map((icon, index) => (
            <React.Fragment key={index}>
              {/* Icon */}
              <div className="relative flex flex-col items-center">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  className={cn(
                    "relative z-10 flex items-center justify-center rounded-full p-2",
                    icon.active
                      ? "bg-gradient-to-r from-purple-700 to-purple-500 shadow-md"
                      : icon.status === "in-progress"
                        ? "bg-secondary relative"
                        : "bg-secondary"
                  )}
                >
                  {icon.status === "in-progress" && (
                    <div className="absolute top-0 right-0 h-1/2 w-1/2 overflow-hidden rounded-tr-full">
                      <div className="absolute top-0 right-0 h-[200%] w-[200%] animate-pulse rounded-full border-2 border-dashed border-purple-500"></div>
                    </div>
                  )}
                  <div
                    className={cn(
                      "bg-background flex items-center justify-center rounded-full p-2"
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
                      : "text-muted-foreground"
                  )}
                >
                  {icon.alt}
                </span>
              </div>

              {/* Connector Line */}
              {index < teamIcons.length - 1 && (
                <div className="flex flex-col items-center">
                  {!icon.active && icon.status === "upcoming" && (
                    <span className="text-muted-less mb-1 text-[9px] font-medium">
                      Coming Soon
                    </span>
                  )}
                  <div
                    className={cn(
                      "h-[2px] w-10",
                      icon.active ? "bg-purple-700" : "bg-muted-less"
                    )}
                  />
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="relative mt-8 grid w-full grid-cols-1 gap-6 sm:gap-16 sm:px-6 md:grid-cols-2">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: 0.5 }}
            key={index}
          >
            <MagicCard
              className="bg-background flex cursor-default flex-col gap-1 border p-4 pr-8 sm:p-6"
              gradientColor="rgba(109, 27, 176, 0.02)"
              gradientFrom="rgba(109, 27, 176, 1)"
              gradientTo="rgba(255, 165, 0, 0.2)"
              gradientSize={300}
            >
              <h6 className="text-md text-foreground font-medium">
                {item.title}
              </h6>
              <p className="text-muted-foreground text-sm">
                {item.description}
              </p>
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
          className="absolute top-1/2 right-1/2 z-10 hidden md:block"
        >
          <div className="bg-background flex flex-row items-center justify-center rounded-full border p-8 shadow-md">
            <Image
              src="/branding/internal/squib.svg"
              alt="Logo"
              width={64}
              height={64}
              priority
              className="rounded-md"
            />
          </div>
          <div className="border-border/25 bg-background/10 absolute top-1/2 right-1/2 flex h-40 w-40 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border p-4" />
        </motion.div>
      </div>
    </div>
  )
}

export default SectionCoreFunctions
