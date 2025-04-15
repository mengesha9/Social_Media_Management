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
const baseStroke = 2
const activeStroke = 3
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
    <section className="relative w-full">
      <div
        ref={containerRef}
        className="relative z-10 w-full max-w-screen-md px-4 mx-auto"
        style={{ height: `${platforms.length * 100}vh` }}
      >
        <div
          ref={stickyRef}
          className="sticky top-0 flex flex-col items-center justify-center gap-6 sm:gap-8 h-screen"
        >
          <div className="w-full px-4 sm:px-6 max-w-2xl mx-auto">
            <div className="text-left sm:text-center">
              {/* <div className="text-[#9153C5] font-medium pb-2 sm:pb-0">
                <div>
                  <p className="text-left sm:text-center">Meet the new age of brand management</p>
                </div>
              </div> */}
              <h3 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-900 sm:text-4xl dark:text-neutral-100 mt-2 pb-3 sm:pb-2">Core Functions</h3>
              <p className="text-muted-foreground mt-2 max-w-lg mx-auto">
                Connect with customers on their terms, across every platform that matters.
              </p>
            </div>
          </div>
          {/* Icons Row */}
          <div className="flex flex-wrap items-center justify-center gap-y-4 gap-x-3 sm:gap-x-4 px-2 w-full">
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
                      className="relative w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center"
                    >
                      <svg
                        width="120%"
                        height="120%"
                        viewBox="0 0 60 60"
                        className="absolute inset-0 -left-[10%] -top-[10%]"
                      >
                        <circle
                          cx="30"
                          cy="30"
                          r={radius}
                          stroke="#e5e7eb"
                          strokeWidth={baseStroke}
                          fill="none"
                        />
                        <motion.circle
                          cx="30"
                          cy="30"
                          r="24"
                          stroke={ringColor}
                          strokeWidth={isActive ? activeStroke : baseStroke}
                          fill="none"
                          strokeDasharray={circumference}
                          style={{ strokeDashoffset: strokeOffset }}
                          transform="rotate(-90 30 30)"
                        />
                      </svg>
                      <motion.div
                        style={{ filter }}
                        className="z-10 flex items-center justify-center w-full h-full rounded-full"
                      >
                        <Image src={platform.src} alt={platform.alt} width={20} height={20} className="w-[18px] h-[18px] sm:w-[20px] sm:h-[20px]" />
                      </motion.div>
                    </motion.div>
                    <span className="mt-1 sm:mt-2 text-[10px] sm:text-xs text-muted-foreground text-center">
                      {platform.alt}
                    </span>
                  </div>

                  {/* Connector line between icons */}
                  {index < platforms.length - 1 && (
                    <motion.div
                      initial={{ scaleX: 0 }}
                      animate={activeIndex > index ? { scaleX: 1 } : { scaleX: 0 }}
                      transition={{ duration: 0.4, ease: "easeInOut" }}
                      className="hidden sm:block h-1 w-10 bg-gray-200 rounded-full -translate-y-2"
                    />
                  )}
                </React.Fragment>
              )
            })}
          </div>

          {/* Active description */}
          <div className="mt-4 w-full max-w-md sm:max-w-xl min-h-[4rem] px-4 text-center">
            {platforms.map((platform, index) => {
              const rangeStart = index * step
              const rangeEnd = rangeStart + step
              
              // Create a narrower progress window within each step for better text animation
              const progressStart = rangeStart + (step * 0.1) // Start 10% into the step
              const progressEnd = rangeStart + (step * 0.6)   // End 60% into the step
              
              const progress = useTransform(
                scrollYProgress, 
                [progressStart, progressEnd], 
                [0, 1],
                { clamp: true }
              )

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
    </section>
  )
}

export default SectionCoreFunctions