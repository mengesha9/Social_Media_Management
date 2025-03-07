"use client"

import React, { useState, useEffect } from "react"

import { ArrowRightIcon } from "@heroicons/react/24/outline"

// import Badge from "@/components/landing/ui/badge"
import Button from "../ui/button"
import Header from "../ui/header"
import { ShimmerButton } from "@/components/magicui/shimmer-button"
import { motion } from "motion/react"
import { TypingAnimation } from "@/components/ui/typing-animation"
// import RotatingTextBox from "@/components/ui/rotating-text-box";
import AnimatedText from "@/components/ui/animated-text"
import "@/styles/rotating-text-box.css"

const SectionHeader = () => {
  const [isMobile, setIsMobile] = useState(false)

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640) // 640px is the 'sm' breakpoint in Tailwind
    }

    checkMobile()
    window.addEventListener("resize", checkMobile)

    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  const handleClick = () => {
    window.open(
      "https://calendar.app.google/HRfTcGLrfStGBAUL8",
      "_blank",
      "noopener,noreferrer"
    )
  }

  return (
    <>
      {isMobile ? (
        // Mobile Layout
        <div className="flex flex-col gap-6 items-center min-h-[80vh] justify-center px-4 pt-0 -mb-16 max-w-screen-md mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="w-full flex justify-start"
          >
            <ShimmerButton
              className="bg-white text-sm text-gray-700 border border-gray-200/80 shadow-sm z-10 cursor-default"
              background="#ffffff"
              shimmerColor="#6E43DC"
              shimmerSize="0.08em"
              borderRadius="0.6rem"
            >
              Clone you and your brand
            </ShimmerButton>
          </motion.div>
          <Header
            title={
              <>
                <div className="flex flex-col w-full">
                  <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1.5rem,min(12vw,calc(95vw/9)),5rem)] font-semibold justify-start text-left w-full leading-tight mb-5">
                    Your Brand is Silent.
                  </div>
                  <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1.5rem,min(12vw,calc(95vw/9)),5rem)] font-semibold justify-start text-left w-full leading-tight mb-5">
                    We Automate
                  </div>
                  <div className="flex items-center justify-start w-full text-[clamp(1.5rem,min(12vw,calc(95vw/9)),5rem)] leading-tight font-semibold">
                    <AnimatedText
                      texts={[
                        "Posting",
                        "Liking",
                        "Commenting",
                        "Replying",
                        "Messaging",
                        "Enriching",
                        "Lead Gen",
                      ]}
                      className="text-[#6E43DC] w-full text-left"
                    />
                  </div>
                </div>
              </>
            }
            subtitle="Boost your social media presence with Squib's AI Agents. Automate brand engagement and drive strategic decisions using intelligent customer data."
            subtitleClassName="font-display: swap pt-12"
            defaultView
          />
          <div className="flex flex-row items-center justify-start w-full">
            <motion.div
              initial={{ opacity: 0, scale: 1 }}
              animate={{
                opacity: [0, 1],
                scale: [1, 1.1, 1],
              }}
              transition={{ duration: 0.5 }}
            >
              <Button
                variant="primary"
                size="md"
                icon={ArrowRightIcon}
                hoverEffect={false}
                onClick={handleClick}
              >
                <TypingAnimation
                  makeTypos={false}
                  className="text-md font-normal text-white"
                >
                  Chat with founders
                </TypingAnimation>
              </Button>
            </motion.div>
          </div>
        </div>
      ) : (
        // Desktop Layout
        <div className="flex flex-col gap-6 items-center min-h-[calc(100vh-4rem)] justify-center px-4 -mt-16 max-w-screen-md mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="w-full flex justify-center"
          >
            <ShimmerButton
              className="bg-white text-sm text-gray-700 border border-gray-200/80 shadow-sm z-10 cursor-default"
              background="#ffffff"
              shimmerColor="#6E43DC"
              shimmerSize="0.08em"
              borderRadius="0.6rem"
            >
              Clone you and your brand
            </ShimmerButton>
          </motion.div>
          <Header
            title={
              <>
                <div className="flex flex-col w-full">
                  <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1rem,min(8vw,calc(95vw/12)),5rem)] font-regular justify-center text-center w-full leading-none pr-4 mb-3">
                    Your Brand is Silent.
                  </div>
                  <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1rem,min(8vw,calc(95vw/8)),5rem)] font-regular justify-center text-center w-full leading-none py-1 lg:py-2 pr-4">
                    We Automate
                  </div>
                  <div className="flex items-center justify-center w-full text-[clamp(1rem,min(8vw,calc(95vw/7)),5rem)] leading-none">
                    <AnimatedText
                      texts={[
                        "Posting",
                        "Liking",
                        "Commenting",
                        "Replying",
                        "Messaging",
                        "Enriching",
                        "Lead Gen",
                      ]}
                      className="text-[#6E43DC] w-full text-center pr-4 mb-0"
                    />
                  </div>
                </div>
              </>
            }
            subtitle="Boost your social media presence with Squib's AI Agents. Automate brand engagement and drive strategic decisions using intelligent customer data."
            subtitleClassName="font-display: swap pt-12"
            defaultView
          />
          <div className="flex flex-row items-center justify-center w-full">
            <motion.div
              initial={{ opacity: 0, scale: 1 }}
              animate={{
                opacity: [0, 1],
                scale: [1, 1.1, 1],
              }}
              transition={{ duration: 0.5 }}
            >
              <Button
                variant="primary"
                size="md"
                icon={ArrowRightIcon}
                hoverEffect={false}
                onClick={handleClick}
              >
                <TypingAnimation
                  makeTypos={false}
                  className="text-md font-normal text-white"
                >
                  Chat with founders
                </TypingAnimation>
              </Button>
            </motion.div>
          </div>
        </div>
      )}
    </>
  )
}

export default SectionHeader
