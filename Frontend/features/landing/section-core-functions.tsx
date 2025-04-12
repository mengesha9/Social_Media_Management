"use client"

import Image from "next/image"
import React, { useRef } from "react"
import { cn } from "@/utils/ui/utils"
import {
  motion,
  useScroll,
  useTransform,
  useMotionValue,
  useMotionValueEvent,
} from "framer-motion"
import Header from "./header/header"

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
      "Squib moderates, welcomes users, and engages your server 24/7 — automatically.",
  },
]

const radius = 24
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

  useMotionValueEvent(currentIndex, "change", (latest) => {
    flooredIndex.set(Math.floor(latest))
  })

  // Clamp final index between 0 and length-1
  const activeIndex = useTransform(flooredIndex, (v) =>
    Math.max(0, Math.min(platforms.length - 1, v))
  )

  return (
    <div
      ref={containerRef}
      className="relative z-10 w-full max-w-screen-md px-4 sm:mx-auto h-[400vh]"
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
            // For each icon, progress from 0 -> 1 across that fraction of scroll
            const progress = useTransform(
              scrollYProgress,
              [rangeStart, rangeEnd],
              [0, 1]
            )

            // Animate ring fill
            const strokeOffset = useTransform(progress, [0, 1], [circumference, 0])
            // Animate grayscale -> full color
            const filter = useTransform(progress, [0, 1], [
              "grayscale(100%)",
              "grayscale(0%)",
            ])

            return (
              <React.Fragment key={index}>
                <div className="relative flex flex-col items-center">
                  {/* Outer circle container: 48x48 ensures perfect alignment */}
                  <div className="relative w-12 h-12 bg-secondary rounded-full overflow-hidden flex items-center justify-center">
                    {/* Purple ring (inset-0 means it fills entire parent) */}
                    <svg
                      width="48"
                      height="48"
                      viewBox="0 0 48 48"
                      className="absolute inset-0"
                    >
                      <circle
                        cx="24"
                        cy="24"
                        r={radius}
                        stroke="#e5e7eb"
                        strokeWidth="4"
                        fill="none"
                      />
                      <motion.circle
                        cx="24"
                        cy="24"
                        r={radius}
                        stroke="#7e22ce"
                        strokeWidth="4"
                        fill="none"
                        strokeDasharray={circumference}
                        style={{ strokeDashoffset: strokeOffset }}
                        transform="rotate(-90 24 24)"
                      />
                    </svg>

                    {/* Icon container (slightly smaller than outer) */}
                    <motion.div
                      style={{ filter }}
                      className="z-10 bg-background flex items-center justify-center rounded-full w-10 h-10"
                    >
                      <Image
                        src={platform.src}
                        alt={platform.alt}
                        width={24}
                        height={24}
                      />
                    </motion.div>
                  </div>

                  {/* Label */}
                  <span className="absolute -bottom-6 text-xs text-muted-foreground">
                    {platform.alt}
                  </span>
                </div>

                {/* Connector line between icons */}
                {index < platforms.length - 1 && (
                  <div className="flex flex-col items-center">
                    <div className="h-[2px] w-10 bg-muted" />
                  </div>
                )}
              </React.Fragment>
            )
          })}
        </div>

        {/* Only show the single active platform description */}
        <div className="mt-16 w-full text-center max-w-xl space-y-2 relative h-[4rem]">
          {platforms.map((platform, index) => (
            <motion.div
              key={index}
              className="absolute top-0 left-0 w-full space-y-2"
              style={{
                display: useTransform(activeIndex, (v) =>
                  v === index ? "block" : "none"
                ),
              }}
            >
              <h3 className="text-xl font-semibold text-foreground">
                {platform.title}
              </h3>
              <p className="text-muted-foreground text-sm sm:text-base">
                {platform.description}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default SectionCoreFunctions
