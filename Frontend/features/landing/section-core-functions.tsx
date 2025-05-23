import React, { useEffect, useRef, useState, useCallback } from "react"
import Image from "next/image"
import { motion } from "motion/react"
import { TextRevealSize } from "./ui/text-reveal-size"

const platforms = [
  {
    src: "/branding/external/landing/team/x.svg",
    alt: "Twitter",
    title: "Twitter Automation",
    description:
      "Posting on Twitter is a grind. Squib's AI learns your brand and engages for you - authentically.",
    comingSoon: false,
  },
  {
    src: "/branding/external/landing/team/linkedin.svg",
    alt: "LinkedIn",
    title: "LinkedIn Outreach",
    description:
      "Squib connects you to high-value leads with tailored messaging on LinkedIn. Coming soon!",
    comingSoon: true,
  },
  {
    src: "/branding/external/landing/team/facebook.svg",
    alt: "Facebook",
    title: "Facebook Community Engagement",
    description:
      "Squib manages replies and grows your presence in Facebook groups and communities. Coming soon!",
    comingSoon: true,
  },
  {
    src: "/branding/external/landing/team/instagram.svg",
    alt: "Instagram",
    title: "Instagram Consistency",
    description:
      "Squib helps you post with creativity and timing for consistent growth. Coming soon!",
    comingSoon: true,
  },
  {
    src: "/branding/external/landing/team/discord.svg",
    alt: "Discord",
    title: "Discord Moderation",
    description:
      "Squib moderates welcomes users and engages your server 24/7 - automatically. Coming soon!",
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
            <h3 className="mt-2 pb-3 text-3xl font-bold tracking-tight text-neutral-900 sm:text-4xl dark:text-neutral-100">
              Core Functions
            </h3>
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
              const ringColor =
                idx === platforms.length - 1 ? "#a855f7" : "#7e22ce"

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
                          stroke="#e5e7eb"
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

                      {/* Icon itself - dulled when not Twitter */}
                      <div
                        className={`z-10 flex items-center justify-center rounded-full ${
                          idx !== 0 ? "opacity-50" : "opacity-100"
                        }`}
                      >
                        <Image
                          src={platform.src}
                          alt={platform.alt}
                          width={20}
                          height={20}
                          className="h-[18px] w-[18px] sm:h-[20px] sm:w-[20px]"
                        />
                      </div>
                    </motion.div>

                    <div className="flex flex-col items-center">
                      <span className="text-muted-foreground mt-1 text-[10px] sm:mt-2 sm:text-xs">
                        {platform.alt}
                      </span>
                      {platform.comingSoon && (
                        <span className="text-[8px] font-medium text-gray-500 sm:text-[9px]">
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
                      className="hidden h-1 w-10 -translate-y-2 rounded-full bg-gray-200 sm:block"
                    />
                  )}
                </React.Fragment>
              )
            })}
          </div>

          {/* Descriptions */}
          <div className="relative mb-20 h-24 w-full max-w-md px-4 text-center sm:max-w-xl">
            {platforms.map((platform, idx) =>
              idx === activeIndex ? (
                <div
                  key={idx}
                  className="absolute inset-x-0 top-0 flex justify-center"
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
