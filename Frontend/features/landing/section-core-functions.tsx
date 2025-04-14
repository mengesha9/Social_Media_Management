"use client"

import Image from "next/image"
import React, { useRef, useState } from "react"
import {
  motion,
  useScroll,
  useTransform,
  useMotionValue,
  useMotionValueEvent,
} from "framer-motion"
import Header from "./header/header"
import { TextRevealSize } from "./ui/text-reveal-size"

const platforms = [
  {
    src: "/branding/external/landing/team/x.svg",
    alt: "Twitter",
    title: "Twitter Automation",
    description:
      "Posting on Twitter is a grind. Squib's AI learns your brand and engages for you - authentically.",
  },
  {
    src: "/branding/external/landing/team/linkedin.svg",
    alt: "LinkedIn",
    title: "LinkedIn Outreach",
    description:
      "Squib connects you to high-value leads with tailored messaging on LinkedIn.",
  },
  {
    src: "/branding/external/landing/team/facebook.svg",
    alt: "Facebook",
    title: "Facebook Community Engagement",
    description:
      "Squib manages replies and grows your presence in Facebook groups and communities.",
  },
  {
    src: "/branding/external/landing/team/instagram.svg",
    alt: "Instagram",
    title: "Instagram Consistency",
    description:
      "Squib helps you post with creativity and timing for consistent growth.",
  },
  {
    src: "/branding/external/landing/team/discord.svg",
    alt: "Discord",
    title: "Discord Moderation",
    description:
      "Squib moderates welcomes users and engages your server 24/7 — automatically.",
  },
]

const radius = 24
const baseStroke = 4
const activeStroke = 6
const circumference = 2 * Math.PI * radius

const SectionCoreFunctions: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const stickyRef = useRef<HTMLDivElement | null>(null)

  // Track scroll progress only once we reach this container:
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  })

  const step = 1 / platforms.length

  // Map overall scroll 0 -> length
  const currentIndex = useTransform(scrollYProgress, [0, 1], [0, platforms.length])
  const flooredIndex = useMotionValue(0)
  const [activeIndex, setActiveIndex] = useState(0)

  useMotionValueEvent(currentIndex, "change", (latest) => {
    const floored = Math.min(platforms.length - 1, Math.floor(latest))
    flooredIndex.set(floored)
    setActiveIndex(floored)
  })

  return (
    <div
      ref={containerRef}
      className="relative z-10 w-full max-w-screen-md px-4 sm:mx-auto h-[425vh]"
    >
      <div
        ref={stickyRef}
        className="sticky top-0 flex flex-col items-center justify-start gap-12 pt-24 sm:pt-32 h-screen"
      >
        <Header
          title="Core Functions"
          subtitle="Meet the new age of brand management"
          size="xl"
        />

        {/* Icons Row */}
        <div className="flex items-center justify-center space-x-3">
          {platforms.map((platform, index) => {
            const rangeStart = index * step
            const rangeEnd = rangeStart + step
            const progress = useTransform(scrollYProgress, [rangeStart, rangeEnd], [0, 1])
            const strokeOffset = useTransform(progress, [0, 1], [circumference, 0])
            const filter = useTransform(progress, [0, 1], ["grayscale(100%)", "grayscale(0%)"])
            const isActive = index === activeIndex
            const ringColor = index === platforms.length - 1 ? "#a855f7" : "#7e22ce"

            return (
              <React.Fragment key={index}>
                <div className="flex flex-col items-center">
                  <motion.div
                    whileHover={{ scale: 1.1 }}
                    animate={isActive ? { scale: 1.1 } : { scale: 1 }}
                    transition={{ type: "spring", stiffness: 300 }}
                    className="relative w-12 h-12 rounded-full overflow-hidden flex items-center justify-center"
                  >
                    <svg width="48" height="48" viewBox="0 0 48 48" className="absolute inset-0">
                      <circle
                        cx="24"
                        cy="24"
                        r={radius}
                        stroke="#e5e7eb"
                        strokeWidth={baseStroke}
                        fill="none"
                      />
                      <motion.circle
                        cx="24"
                        cy="24"
                        r={radius}
                        stroke={ringColor}
                        strokeWidth={isActive ? activeStroke : baseStroke}
                        fill="none"
                        strokeDasharray={circumference}
                        style={{ strokeDashoffset: strokeOffset }}
                        transform="rotate(-90 24 24)"
                      />
                    </svg>
                    <motion.div
                      style={{ filter }}
                      className="z-10 bg-background flex items-center justify-center w-10 h-10 rounded-full"
                    >
                      <Image src={platform.src} alt={platform.alt} width={24} height={24} />
                    </motion.div>
                  </motion.div>
                  <span className="mt-2 text-xs text-muted-foreground text-center">
                    {platform.alt}
                  </span>
                </div>

                {/* Connector line between icons */}
                {index < platforms.length - 1 && (
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={activeIndex > index ? { scaleX: 1 } : { scaleX: 0 }}
                    transition={{ duration: 0.4, ease: "easeInOut" }}
                    className="h-1 w-10 bg-gray-200 rounded-full -translate-y-2"
                  />
                )}
              </React.Fragment>
            )
          })}
        </div>

        {/* Active description */}
        <div className="mt-5 w-full max-w-xl min-h-[6rem] text-center">
          {platforms.map((platform, index) => {
            const rangeStart = index * step
            const rangeEnd = rangeStart + step
            const progress = useTransform(scrollYProgress, [rangeStart, rangeEnd], [0, 1])

            if (index !== activeIndex) return null

            return (
              <div key={index} className="w-full">
                <TextRevealSize scrollProgress={progress}>
                  {platform.description}
                </TextRevealSize>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

export default SectionCoreFunctions