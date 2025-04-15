"use client"

import React, { useEffect } from "react"

import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"
import Header from "@/features/landing/header/header"
import { motion, LayoutGroup } from "motion/react"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import "@/styles/rotating-text-box.css"
import { useRouter } from "next/navigation"
import { BorderBeam } from "@/features/landing/components/boarder-beam"
import WordListSwap from "@/features/landing/components/word-list-swap"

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

  const handleClick = () => {
    router.push("/accounts/sign-up")
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-screen-md flex-col items-start sm:items-center justify-center gap-6 px-4 sm:min-h-[80vh] sm:justify-start sm:pt-[20vh] md:pt-[25vh] lg:pt-0 lg:justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
        className="flex w-full justify-start sm:justify-center"
      >
        <Button
          variant="outline"
          size="default"
          className="hover:bg-background relative z-10 cursor-default overflow-hidden hover:shadow-md text-sm sm:text-base"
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
                <div className="font-regular tracking-tight text-neutral-900 dark:text-neutral-100 mb-3 flex w-full justify-start sm:justify-center overflow-hidden text-left sm:text-center text-[clamp(1.5rem,8vw,4rem)] leading-tight whitespace-nowrap">
                  {textContent.heading1}
                </div>
                <div className="font-regular flex w-full flex-wrap sm:flex-nowrap justify-start sm:justify-center gap-4 overflow-hidden text-left sm:text-center text-[clamp(1.5rem,8vw,4rem)] leading-tight">
                  {textContent.heading2}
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
        subtitleClassName="font-display: swap pt-8 text-left sm:text-center"
        defaultView
      />
      <div className="flex w-full flex-row items-center justify-start sm:justify-center">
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
  )
}

export default SectionHeader
