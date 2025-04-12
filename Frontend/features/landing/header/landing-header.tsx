"use client"

import React, { useState, useEffect } from "react"

import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"
import Header from "@/features/landing/header/header"
import { motion, LayoutGroup } from "motion/react"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import "@/styles/rotating-text-box.css"
import { useRouter } from "next/navigation"
import { BorderBeam } from "@/features/landing/components/boarder-beam"
import WordListSwap from "@/features/landing/components/word-list-swap"

type ScreenSize = "mobile" | "tablet-sm" | "tablet-lg" | "laptop"

const SectionHeader = () => {
  const router = useRouter()
  // Text constants that can be changed in one place
  const textContent = {
    shimmerButton: "Start Automating in 60 Seconds",
    heading1: "Your AI Clone for Twitter",
    heading2: "Always",
    rotatingTexts: [
      "Posting",
      "Liking",
      "Commenting",
      "Replying",
      "Interacting",
      "Messaging",
      "Lead Gen",
      "Growing",
    ],
    subtitle:
      "Boost your Twitter presence with Squib's AI Agents. Automate brand engagement and drive strategic decisions using intelligent customer data.",
    buttonText: "Deploy Your Agent Now",
  }

  const [screenSize, setScreenSize] = useState<ScreenSize>("laptop")

  useEffect(() => {
    const checkScreenSize = () => {
      if (window.innerWidth < 640) {
        setScreenSize("mobile")
      } else if (window.innerWidth < 768) {
        setScreenSize("tablet-sm")
      } else if (window.innerWidth < 1024) {
        setScreenSize("tablet-lg")
      } else {
        setScreenSize("laptop")
      }
    }

    checkScreenSize()
    window.addEventListener("resize", checkScreenSize)

    return () => {
      window.removeEventListener("resize", checkScreenSize)
    }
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
            <Button
              variant="outline"
              size="default"
              className="hover:bg-background relative z-10 cursor-default overflow-hidden hover:shadow-md"
            >
              {textContent.shimmerButton}
              <BorderBeam
                duration={3}
                size={40}
                colorFrom="#9153c5"
                colorTo="#ff8904"
              />
            </Button>
          </motion.div>
          <Header
            title={
              <>
                <LayoutGroup>
                  <div className="flex w-full flex-col">
                    <div className="mb-3 flex w-full justify-start overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold whitespace-nowrap">
                      {textContent.heading1}
                    </div>
                    <div className="mb-3 flex w-full justify-start overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold whitespace-nowrap">
                      {textContent.heading2}
                    </div>
                    <div className="flex w-full items-center justify-start text-[clamp(1.5rem,8vw,4rem)] leading-tight font-semibold">
                      {/* <AnimatedText
                        texts={textContent.rotatingTexts}
                        mainClassName="text-white inline-flex whitespace-nowrap px-4 py-2 bg-[#9153c5] rounded-2xl text-[clamp(1.5rem,8vw,4rem)] font-semibold z-10 smooth-width-transition"
                        staggerFrom="last"
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "-120%" }}
                        staggerDuration={0.025}
                        splitLevelClassName="overflow-hidden"
                        transition={{
                          type: "spring",
                          damping: 30,
                          stiffness: 400,
                        }}
                        rotationInterval={2000}
                      /> */}
                    </div>
                  </div>
                </LayoutGroup>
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
              <Button variant="primary" size="default" onClick={handleClick}>
                <TypingAnimation
                  makeTypos={false}
                  className="text-md font-normal text-white"
                >
                  {textContent.buttonText}
                </TypingAnimation>
                <ArrowRightIcon className="h-5 w-5 stroke-[1.5]" />
              </Button>
            </motion.div>
          </div>
          <div className="group relative mt-4 h-16"></div>
        </div>
      ) : screenSize === "tablet-sm" || screenSize === "tablet-lg" ? (
        // Tablet Layout
        <div className="mx-auto flex max-w-screen-md flex-col items-center justify-start gap-6 px-4 pt-[30vh]">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
            className="flex w-full justify-center"
          >
            <Button
              variant="outline"
              size="default"
              className="hover:bg-background relative z-10 cursor-default overflow-hidden hover:shadow-md"
            >
              {textContent.shimmerButton}
              <BorderBeam
                duration={3}
                size={40}
                colorFrom="#9153c5"
                colorTo="#ff8904"
              />
            </Button>
          </motion.div>
          <Header
            title={
              <>
                <LayoutGroup>
                  <div className="flex w-full flex-col">
                    <div className="font-regular mb-3 flex w-full justify-center overflow-hidden text-center text-[clamp(1.5rem,8vw,4rem)] leading-tight whitespace-nowrap">
                      {textContent.heading1}
                    </div>
                    <div className="font-regular flex w-full justify-center overflow-hidden py-1 text-center text-[clamp(1.5rem,8vw,4rem)] leading-tight whitespace-nowrap">
                      {textContent.heading2}
                    </div>
                    <div className="flex w-full items-center justify-center text-[clamp(1.5rem,8vw,4rem)] leading-tight">
                      {/* <AnimatedText
                        texts={textContent.rotatingTexts}
                        mainClassName="text-white inline-flex whitespace-nowrap px-4 py-2 bg-[#9153c5] rounded-2xl text-[clamp(1.5rem,8vw,4rem)] font-semibold z-10 smooth-width-transition"
                        staggerFrom="last"
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "-120%" }}
                        staggerDuration={0.025}
                        splitLevelClassName="overflow-hidden"
                        transition={{
                          type: "spring",
                          damping: 30,
                          stiffness: 400,
                        }}
                        rotationInterval={2000}
                      /> */}
                    </div>
                  </div>
                </LayoutGroup>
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
              <Button variant="primary" size="default" onClick={handleClick}>
                <TypingAnimation
                  makeTypos={false}
                  className="text-md font-normal text-white"
                >
                  {textContent.buttonText}
                </TypingAnimation>
                <ArrowRightIcon className="h-5 w-5 stroke-[1.5]" />
              </Button>
            </motion.div>
          </div>
          <div className="group relative mt-4 h-16"></div>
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
            <Button
              variant="outline"
              size="default"
              className="hover:bg-background relative z-10 cursor-default overflow-hidden hover:shadow-md"
            >
              {textContent.shimmerButton}
              <BorderBeam
                duration={3}
                size={40}
                colorFrom="#9153c5"
                colorTo="#ff8904"
              />
            </Button>
          </motion.div>
          <Header
            title={
              <>
                <LayoutGroup>
                  <div className="flex w-full flex-col">
                    <div className="font-regular mb-3 flex w-full flex-nowrap justify-center overflow-hidden pr-4 text-center text-[clamp(1rem,min(8vw,calc(95vw/12)),5rem)] leading-none whitespace-nowrap">
                      {textContent.heading1}
                    </div>

                    <div className="flex w-full items-center justify-center text-[clamp(1rem,min(8vw,calc(95vw/7)),5rem)] leading-none">
                      <div className="font-regular flex flex-nowrap justify-center overflow-hidden py-1 pr-8 text-[clamp(1rem,min(8vw,calc(95vw/8)),5rem)] leading-none whitespace-nowrap lg:py-4">
                        {textContent.heading2}
                      </div>
                      <WordListSwap
                        texts={textContent.rotatingTexts}
                        mainClassName="px-2 sm:px-2 md:px-3 bg-[#9153c5] text-white overflow-hidden py-0.5 sm:py-1 md:py-2 justify-center rounded-lg smooth-width-transition z-10"
                        staggerFrom={"last"}
                        loop={true}
                        auto={true}
                        splitBy={"characters"}
                        animatePresenceInitial={true}
                        initial={{ y: "100%" }}
                        animate={{ y: 0 }}
                        exit={{ y: "-120%" }}
                        staggerDuration={0.025}
                        splitLevelClassName="overflow-hidden pb-0.5 sm:pb-1 md:pb-1"
                        elementLevelClassName="pb-1"
                        transition={{
                          type: "spring",
                          damping: 30,
                          stiffness: 400,
                        }}
                        rotationInterval={2000}
                      />
                    </div>
                  </div>
                </LayoutGroup>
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
              <Button variant="primary" size="default" onClick={handleClick}>
                <TypingAnimation
                  makeTypos={false}
                  className="text-md font-normal text-white"
                >
                  {textContent.buttonText}
                </TypingAnimation>
                <ArrowRightIcon className="h-5 w-5 stroke-[1.5]" />
              </Button>
            </motion.div>
          </div>
          <div className="group relative mt-4 h-16"></div>
        </div>
      )}
    </>
  )
}

export default SectionHeader
