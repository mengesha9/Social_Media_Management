"use client"

import React, { useState, useEffect } from "react"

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
  // Text constants that can be changed in one place
  const textContent = {
    shimmerButton: "Start Automating in 60 Seconds",
    heading1: "Your AI Clone for Twitter",
    heading2: "",
    rotatingTexts: [
      "Posting",
      "Liking",
      "Commenting",
      "Replying",
      "Messaging",
      "Lead Gen",
      "Interacting",
      "Growth",
    ],
    subtitle:
      "Boost your Twitter presence with Squib's AI Agents. Automate brand engagement and drive strategic decisions using intelligent customer data.",
    buttonText: "Deploy Your Agent Now",
  }

  const [screenSize, setScreenSize] = useState("desktop")

  useEffect(() => {
    const checkScreenSize = () => {
      if (window.innerWidth < 640) {
        setScreenSize("mobile")
      } else if (window.innerWidth < 1024) {
        setScreenSize("tablet")
      } else {
        setScreenSize("desktop")
      }
    }

    checkScreenSize()
    window.addEventListener("resize", checkScreenSize)

    return () => window.removeEventListener("resize", checkScreenSize)
  }, [])

  const handleClick = () => {
    router.push("/accounts/sign-up")
  }

  return (
    <>
      {screenSize === "mobile" ? (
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
              shimmerColor="#9153c5"
              shimmerSize="0.08em"
              borderRadius="0.6rem"
            >
              {textContent.shimmerButton}
            </ShimmerButton>
          </motion.div>
          <Header
            title={
              <>
                <div className="flex flex-col w-full">
                  <div className="flex overflow-hidden text-[clamp(1.5rem,8vw,4rem)] font-semibold justify-start text-left w-full leading-tight mb-3 whitespace-nowrap">
                    {textContent.heading1}
                  </div>
                  <div className="flex overflow-hidden text-[clamp(1.5rem,8vw,4rem)] font-semibold justify-start text-left w-full leading-tight mb-3 whitespace-nowrap">
                    {textContent.heading2}
                  </div>
                  <div className="flex items-center justify-start w-full text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold">
                    <AnimatedText
                      texts={textContent.rotatingTexts}
                      className="text-[#9153c5] w-full text-left text-[clamp(1.5rem,8vw,4rem)] font-semibold whitespace-nowrap"
                    />
                  </div>
                </div>
              </>
            }
            subtitle={textContent.subtitle}
            subtitleClassName="font-display: swap pt-8"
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
                  {textContent.buttonText}
                </TypingAnimation>
              </Button>
            </motion.div>
          </div>
        </div>
      ) : screenSize === "tablet" ? (
        // Tablet/Laptop Small Layout
        <div className="flex flex-col gap-6 items-center justify-start px-4 max-w-screen-md mx-auto pt-[30vh]">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="w-full flex justify-center"
          >
            <ShimmerButton
              className="bg-white text-sm text-gray-700 border border-gray-200/80 shadow-sm z-10 cursor-default"
              background="#ffffff"
              shimmerColor="#9153c5"
              shimmerSize="0.08em"
              borderRadius="0.6rem"
            >
              {textContent.shimmerButton}
            </ShimmerButton>
          </motion.div>
          <Header
            title={
              <>
                <div className="flex flex-col w-full">
                  <div className="flex overflow-hidden text-[clamp(1.5rem,8vw,4rem)] font-regular justify-center text-center w-full leading-tight mb-3 whitespace-nowrap">
                    {textContent.heading1}
                  </div>
                  <div className="flex overflow-hidden text-[clamp(1.5rem,8vw,4rem)] font-regular justify-center text-center w-full leading-tight py-1 whitespace-nowrap">
                    {textContent.heading2}
                  </div>
                  <div className="flex items-center justify-center w-full text-[clamp(1.5rem,8vw,4rem)] leading-tight">
                    <AnimatedText
                      texts={textContent.rotatingTexts}
                      className="text-[#9153c5] w-full text-center mb-0 text-[clamp(1.5rem,8vw,4rem)] whitespace-nowrap"
                    />
                  </div>
                </div>
              </>
            }
            subtitle={textContent.subtitle}
            subtitleClassName="font-display: swap pt-8"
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
                  {textContent.buttonText}
                </TypingAnimation>
              </Button>
            </motion.div>
          </div>
        </div>
      ) : (
        // Desktop Layout
        <div className="flex flex-col gap-6 items-center min-h-[calc(100vh-4rem)] justify-center px-4 max-w-screen-md mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="w-full flex justify-center"
          >
            <ShimmerButton
              className="bg-white text-sm text-gray-700 border border-gray-200/80 shadow-sm z-10 cursor-default"
              background="#ffffff"
              shimmerColor="#9153c5"
              shimmerSize="0.08em"
              borderRadius="0.6rem"
            >
              {textContent.shimmerButton}
            </ShimmerButton>
          </motion.div>
          <Header
            title={
              <>
                <div className="flex flex-col w-full">
                  <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1rem,min(8vw,calc(95vw/12)),5rem)] font-regular justify-center text-center w-full leading-none pr-4 mb-3">
                    {textContent.heading1}
                  </div>
                  <div className="flex flex-nowrap whitespace-nowrap overflow-hidden text-[clamp(1rem,min(8vw,calc(95vw/8)),5rem)] font-regular justify-center text-center w-full leading-none py-1 lg:py-2 pr-4">
                    {textContent.heading2}
                  </div>
                  <div className="flex items-center justify-center w-full text-[clamp(1rem,min(8vw,calc(95vw/7)),5rem)] leading-none">
                    <AnimatedText
                      texts={textContent.rotatingTexts}
                      className="text-[#9153c5] w-full text-center pr-4 mb-0"
                    />
                  </div>
                </div>
              </>
            }
            subtitle={textContent.subtitle}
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
                  {textContent.buttonText}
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
