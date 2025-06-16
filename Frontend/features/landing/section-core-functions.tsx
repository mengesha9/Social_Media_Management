import React, { useEffect, useRef, useState, useCallback } from "react"
import Image from "next/image"
import { motion } from "motion/react"
import { TextRevealSize } from "./ui/text-reveal-size"

import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import InstagramIcon from "@/components/interface/brand-icons/instagram-icon"
import DiscordIcon from "@/components/interface/brand-icons/discord-icon"
import FacebookIcon from "@/components/interface/brand-icons/facebook-icon"

const platforms = [
  {
    IconComponent: TwitterIcon,
    alt: "Twitter",
    title: "Twitter Automation",
    description:
      "Posting on Twitter is a grind. Squib's AI learns your voice and engages for you - authentically.",
    comingSoon: false,
  },
  {
    IconComponent: LinkedInIcon,
    alt: "LinkedIn",
    title: "LinkedIn Outreach",
    description:
      "Squib analyzes your LinkedIn feed delivering high quality posts and replies to your audience.",
    comingSoon: true,
  },
  {
    IconComponent: FacebookIcon,
    alt: "Facebook",
    title: "Facebook Community Engagement",
    description:
      "Auto-join communities, engage with members, and grow your presence.",
    comingSoon: true,
  },
  {
    IconComponent: InstagramIcon,
    alt: "Instagram",
    title: "Instagram Consistency",
    description:
      "Generate high-value captions alongside high quality images with automated DM campaigns.",
    comingSoon: true,
  },
  {
    IconComponent: DiscordIcon,
    alt: "Discord",
    title: "Discord Moderation",
    description:
      "Moderate your server asynchronously, answer questions , and engage with your community automatically.",
    comingSoon: true,
  },
]

const radius = 24
const baseStroke = 2
const activeStroke = 3
const circumference = 2 * Math.PI * radius
const intervalMs = 3000

export const SectionCoreFunctions: React.FC = React.memo(() => {
  const [activeIndex, setActiveIndex] = useState(0)
  const timerRef = useRef<number | null>(null)

  const startLoop = useCallback(() => {
    if (timerRef.current !== null) clearInterval(timerRef.current)
    timerRef.current = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % platforms.length)
    }, intervalMs)
  }, [])

  useEffect(() => {
    startLoop()
    return () => {
      if (timerRef.current !== null) clearInterval(timerRef.current)
    }
  }, [startLoop])

  const handleIconClick = (idx: number) => {
    setActiveIndex(idx)
    startLoop()
  }

  return (
    <section className="relative mb-22 w-full">
      <div className="relative z-10 mx-auto w-full max-w-screen-md px-4">
        <div className="flex flex-col items-center justify-center gap-6 sm:gap-8">
          {/* Header */}
          <div className="mx-auto w-full max-w-2xl px-4 text-center sm:px-6">
            <h2 className="text-foreground mt-2 pb-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Core Functions
            </h2>
            <p className="text-muted-foreground mx-auto mt-2 max-w-lg">
              Connect with customers on their terms, across every platform that
              matters.
            </p>
          </div>

          {/* Icons + Connectors */}
          <div className="flex w-full flex-wrap items-center justify-center gap-x-3 gap-y-4 px-2 sm:gap-x-4">
            {platforms.map((platform, idx) => {
              const isActive = idx === activeIndex
              const isDone = idx < activeIndex
              const ringColor = "var(--primary)"
              const secondaryRingColor = "var(--border)"

              return (
                <React.Fragment key={idx}>
                  {/* Icon + Ring */}
                  <div className="flex flex-col items-center">
                    <motion.div
                      onClick={() => handleIconClick(idx)}
                      whileHover={{ scale: 1.1 }}
                      animate={
                        isActive || isDone ? { scale: 1.1 } : { scale: 1 }
                      }
                      transition={{ type: "spring", stiffness: 300 }}
                      className="relative flex h-10 w-10 cursor-pointer items-center justify-center sm:h-12 sm:w-12"
                    >
                      <svg
                        width="120%"
                        height="120%"
                        viewBox="0 0 60 60"
                        className="absolute inset-0 -top-[10%] -left-[10%]"
                      >
                        {/* background circle */}
                        <circle
                          cx="30"
                          cy="30"
                          r={radius}
                          stroke={secondaryRingColor}
                          strokeWidth={baseStroke}
                          fill="none"
                        />
                        {/* progress ring */}
                        <motion.circle
                          key={`${idx}-${activeIndex}`}
                          cx="30"
                          cy="30"
                          r={radius}
                          stroke={ringColor}
                          strokeWidth={isActive ? activeStroke : baseStroke}
                          fill="none"
                          strokeDasharray={circumference}
                          initial={{ strokeDashoffset: circumference }}
                          animate={{
                            strokeDashoffset: isDone
                              ? 0
                              : isActive
                                ? 0
                                : circumference,
                          }}
                          transition={{
                            duration: isActive ? intervalMs / 1000 : 0,
                            ease: "linear",
                          }}
                          transform="rotate(-90 30 30)"
                        />
                      </svg>
                      <div
                        className={`text-muted-foreground z-10 flex items-center justify-center rounded-full ${
                          idx !== 0 ? "opacity-50" : "opacity-100"
                        }`}
                      >
                        <platform.IconComponent className="h-5 w-5 sm:h-6 sm:w-6" />
                      </div>
                    </motion.div>

                    <div className="flex flex-col items-center">
                      <span className="text-muted-foreground mt-1 text-[10px] sm:mt-2 sm:text-xs">
                        {platform.alt}
                      </span>
                      {platform.comingSoon && (
                        <span className="text-muted-foreground text-[8px] font-medium sm:text-[9px]">
                          Coming Soon
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Connector */}
                  {idx < platforms.length - 1 && (
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={isDone ? { scaleX: 1 } : { scaleX: 0 }}
                      transition={{ duration: 0.4, ease: "easeInOut" }}
                      className="bg-border hidden h-1 w-10 -translate-y-2 rounded-full sm:block"
                    />
                  )}
                </React.Fragment>
              )
            })}
          </div>

          {/* Descriptions */}
          <div className="relative mb-20 h-24 w-full max-w-md px-4 text-left sm:max-w-xl sm:text-center">
            {platforms.map((platform, idx) =>
              idx === activeIndex ? (
                <div
                  key={idx}
                  className="absolute inset-x-0 top-0 flex justify-start sm:justify-center"
                >
                  <TextRevealSize scrollProgress={1}>
                    {platform.description}
                  </TextRevealSize>
                </div>
              ) : null
            )}
          </div>
        </div>
      </div>
    </section>
  )
})

export default SectionCoreFunctions
