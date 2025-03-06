"use client"

import React from "react"

import { ArrowRightIcon } from "@heroicons/react/24/outline"
import Button from "../ui/button"
import Header from "../ui/header"
import { ShimmerButton } from "@/components/magicui/shimmer-button"
import { motion } from "motion/react"
import { TypingAnimation } from "@/components/ui/typing-animation"
import AnimatedText from "@/components/ui/animated-text"
import "@/styles/rotating-text-box.css"
import { useRouter } from "next/navigation" 

const SectionHeader = () => {
  const router = useRouter()

  const handleClick = () => {
    router.push("/accounts/sign-up")
  }

  return (
    <div className="flex flex-col gap-8 items-center min-h-[80vh] sm:min-h-[calc(100vh-4rem)] justify-center px-4 pt-0 sm:pt-4 -mb-16 sm:mb-0 max-w-screen-md mx-auto">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="w-full flex justify-start sm:justify-center"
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
              <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1rem,min(8vw,calc(95vw/12)),5rem)] font-regular sm:font-regular justify-start sm:justify-center text-left sm:text-center w-full leading-none sm:pr-4 mb-4 sm:mb-0 max-sm:font-semibold">
                Your Brand is Silent.
              </div>
              <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1rem,min(8vw,calc(95vw/8)),5rem)] font-regular sm:font-regular justify-start sm:justify-center text-left sm:text-center w-full leading-none lg:py-2 md:py-1 sm:pr-4 mb-4 sm:mb-0 max-sm:font-semibold">
                We Automate
              </div>
              <div className="flex items-center justify-start sm:justify-center w-full text-[clamp(1rem,min(8vw,calc(95vw/7)),5rem)] leading-none lg:py-2 md:py-1 max-sm:font-semibold">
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
                  className="text-[#6E43DC] w-full text-left sm:text-center sm:pr-4 mb-4 sm:mb-0"
                />
              </div>
            </div>
          </>
        }
        subtitle="Boost your social media presence with Squib's AI Agents. Automate brand engagement and drive strategic decisions using intelligent customer data."
        subtitleClassName="font-display: swap pt-12"
        defaultView
      />
      <div className="flex flex-row items-center justify-start sm:justify-center w-full">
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
              Get Started
            </TypingAnimation>
          </Button>
        </motion.div>
      </div>
    </div>
  )
}

export default SectionHeader
