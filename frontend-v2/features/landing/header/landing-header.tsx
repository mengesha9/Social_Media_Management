"use client"

import React, { useState, useEffect } from "react"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import Header from "@/features/landing/header/header"
import { motion } from "motion/react"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import AnimatedText from "../ui/animated-text"
import "@/styles/rotating-text-box.css"
import { useRouter } from "next/navigation"
import HeaderButton from "../ui/header-button"
import { ShimmerButton } from "../ui/shimmer-button"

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
        <div className="mx-auto -mb-16 flex min-h-[80vh] max-w-screen-md flex-col items-center justify-center gap-6 px-4 pt-0">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="flex w-full justify-start"
          >
            <ShimmerButton
              className="text-foreground-secondary border-border/80 bg-background z-10 cursor-default border text-sm shadow-sm"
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
                <div className="flex w-full flex-col">
                  <div className="mb-3 flex w-full justify-start overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold whitespace-nowrap">
                    {textContent.heading1}
                  </div>
                  <div className="mb-3 flex w-full justify-start overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold whitespace-nowrap">
                    {textContent.heading2}
                  </div>
                  <div className="flex w-full items-center justify-start text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold">
                    <AnimatedText
                      texts={textContent.rotatingTexts}
                      className="text-primary w-full text-left text-[clamp(1.5rem,8vw,4rem)] font-semibold whitespace-nowrap"
                    />
                  </div>
                </div>
              </>
            }
            subtitle={textContent.subtitle}
            subtitleClassName="font-display: swap pt-8"
            defaultView
          />
          <div className="flex w-full flex-row items-center justify-start">
            <motion.div
              initial={{ opacity: 0, scale: 1 }}
              animate={{
                opacity: [0, 1],
                scale: [1, 1.1, 1],
              }}
              transition={{ duration: 0.5 }}
            >
              <HeaderButton
                variant="primary"
                size="md"
                icon={ArrowRightIcon}
                hoverEffect={false}
                onClick={handleClick}
              >
                <TypingAnimation
                  makeTypos={false}
                  className="text-md text-background font-normal"
                >
                  {textContent.buttonText}
                </TypingAnimation>
              </HeaderButton>
            </motion.div>
          </div>
        </div>
      ) : screenSize === "tablet" ? (
        // Tablet/Laptop Small Layout
        <div className="mx-auto flex max-w-screen-md flex-col items-center justify-start gap-6 px-4 pt-[30vh]">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="flex w-full justify-center"
          >
            <ShimmerButton
              className="border-border/80 bg-background text-foreground-secondary z-10 cursor-default border text-sm shadow-sm"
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
                <div className="flex w-full flex-col">
                  <div className="font-regular mb-3 flex w-full justify-center overflow-hidden text-center text-[clamp(1.5rem,8vw,4rem)] leading-tight whitespace-nowrap">
                    {textContent.heading1}
                  </div>
                  <div className="font-regular flex w-full justify-center overflow-hidden py-1 text-center text-[clamp(1.5rem,8vw,4rem)] leading-tight whitespace-nowrap">
                    {textContent.heading2}
                  </div>
                  <div className="flex w-full items-center justify-center text-[clamp(1.5rem,8vw,4rem)] leading-tight">
                    <AnimatedText
                      texts={textContent.rotatingTexts}
                      className="text-primary mb-0 w-full text-center text-[clamp(1.5rem,8vw,4rem)] whitespace-nowrap"
                    />
                  </div>
                </div>
              </>
            }
            subtitle={textContent.subtitle}
            subtitleClassName="font-display: swap pt-8"
            defaultView
          />
          <div className="flex w-full flex-row items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 1 }}
              animate={{
                opacity: [0, 1],
                scale: [1, 1.1, 1],
              }}
              transition={{ duration: 0.5 }}
            >
              <HeaderButton
                variant="primary"
                size="md"
                icon={ArrowRightIcon}
                hoverEffect={false}
                onClick={handleClick}
              >
                <TypingAnimation
                  makeTypos={false}
                  className="text-md text-background font-normal"
                >
                  {textContent.buttonText}
                </TypingAnimation>
              </HeaderButton>
            </motion.div>
          </div>
        </div>
      ) : (
        // Desktop Layout
        <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-screen-md flex-col items-center justify-center gap-6 px-4">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="flex w-full justify-center"
          >
            <ShimmerButton
              className="border-border/80 bg-background text-foreground-secondary z-10 cursor-default border text-sm shadow-sm"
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
                <div className="flex w-full flex-col">
                  <div className="font-regular mb-3 flex w-full flex-nowrap justify-center overflow-hidden pr-4 text-center text-[clamp(1rem,min(8vw,calc(95vw/12)),5rem)] leading-none whitespace-nowrap">
                    {textContent.heading1}
                  </div>
                  <div className="font-regular flex w-full flex-nowrap justify-center overflow-hidden py-1 pr-4 text-center text-[clamp(1rem,min(8vw,calc(95vw/8)),5rem)] leading-none whitespace-nowrap lg:py-2">
                    {textContent.heading2}
                  </div>
                  <div className="flex w-full items-center justify-center text-[clamp(1rem,min(8vw,calc(95vw/7)),5rem)] leading-none">
                    <AnimatedText
                      texts={textContent.rotatingTexts}
                      className="text-primary mb-0 w-full pr-4 text-center"
                    />
                  </div>
                </div>
              </>
            }
            subtitle={textContent.subtitle}
            subtitleClassName="font-display: swap pt-12"
            defaultView
          />
          <div className="flex w-full flex-row items-center justify-center">
            <motion.div
              initial={{ opacity: 0, scale: 1 }}
              animate={{
                opacity: [0, 1],
                scale: [1, 1.1, 1],
              }}
              transition={{ duration: 0.5 }}
            >
              <HeaderButton
                variant="primary"
                size="md"
                icon={ArrowRightIcon}
                hoverEffect={false}
                onClick={handleClick}
              >
                <TypingAnimation
                  makeTypos={false}
                  className="text-md text-background font-normal"
                >
                  {textContent.buttonText}
                </TypingAnimation>
              </HeaderButton>
            </motion.div>
          </div>
        </div>
      )}
    </>
  )
}

export default SectionHeader
