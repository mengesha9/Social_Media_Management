"use client"

import { Button } from "@/components/ui/button"
import { BorderBeam } from "@/features/landing/components/border-beam"
import WordListSwap from "@/features/landing/components/word-list-swap"
import Header from "@/features/landing/header/header"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import "@/styles/rotating-text-box.css"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { LayoutGroup, motion } from "motion/react"
import { useRouter } from "next/navigation"
import React, { useLayoutEffect, useState } from "react"
import SectionValidation from "../section-validation"
import "./pulse-button.css"
import Link from "next/link"

const SectionHeader: React.FC = () => {
  const router = useRouter()
  const [shouldAnimate, setShouldAnimate] = useState(false)
  const [isHovered, setIsHovered] = useState(false)

  useLayoutEffect(() => {
    const timer = setTimeout(() => {
      setShouldAnimate(true)
    }, 100)

    return () => clearTimeout(timer)
  }, [])

  const textContent = {
    shimmerButton: "Try Free - No Credit Card",
    heading1: "Own Your Voice at Scale with",
    heading2: "Always",
    rotatingTexts: [
      "LinkedIn",
      "Twitter/X",
      "Multiple Accounts",
      "24/7 Automation",
      "Your Digital Twin",
      "Brand Growth",
      "Smart Engagement",
    ],
    subtitle:
      "Create your own AI digital twin that sounds exactly like you. Save $80k/year with 24/7 autonomous brand growth on X and LinkedIn. Talk to your twin, deploy across multiple accounts, and let AI handle engagement while you focus on what matters.",
    buttonText: "Create Your Free Twin",
  }

  // Animation properties only applied after initial render
  const shimmerButtonProps = shouldAnimate
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        transition: { duration: 0.5 },
      }
    : {
        initial: { opacity: 1 },
        animate: { opacity: 1 },
      }

  return (
    <div className="flex w-full flex-col">
      <div className="mx-auto flex w-full max-w-screen-md flex-col items-start justify-center gap-6 px-4 pt-24 sm:items-center sm:justify-start sm:px-6 lg:justify-center lg:px-8">
        {/* shimmer button */}
        <motion.div
          initial={{ scaleX: 1 }}
          animate={isHovered ? { scaleX: 1.08 } : { scaleX: 1 }}
          transition={{ type: "spring", stiffness: 300, damping: 20 }}
          className="flex w-full justify-start sm:justify-center"
        >
          <Link href="/accounts/sign-up" passHref>
            <Button
              variant="outline"
              size="default"
              className="hover:bg-background group relative z-10 cursor-pointer overflow-hidden text-sm hover:shadow-md sm:text-base"
              onMouseEnter={() => setIsHovered(true)}
              onMouseLeave={() => setIsHovered(false)}
            >
              <span
                className={`flex w-full items-center transition-all duration-200 ${isHovered ? "justify-start" : "justify-center"}`}
              >
                <span className="pulsing-circle mr-2 h-4 w-4"></span>
                {textContent.shimmerButton}
                {isHovered && (
                  <motion.span
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -8 }}
                    transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    className="ml-2 flex items-center"
                  >
                    <ArrowRightIcon className="h-4 w-4" />
                  </motion.span>
                )}
              </span>
              <BorderBeam
                duration={3}
                size={40}
                colorFrom="#9153c5"
                colorTo="#ff8904"
              />
            </Button>
          </Link>
        </motion.div>

        {/* main title + rotating */}
        <Header
          title={
            <LayoutGroup>
              <div className="flex w-full flex-col">
                <div className="font-regular text-foreground mb-2 flex w-full justify-start overflow-hidden text-left text-[clamp(1.25rem,6vw,3rem)] leading-tight tracking-tight whitespace-nowrap sm:justify-center sm:text-center sm:text-[clamp(1.5rem,8vw,4rem)]">
                  {textContent.heading1}
                </div>
                <div className="font-white flex w-full flex-wrap justify-start gap-4 overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight sm:flex-nowrap sm:justify-center sm:text-center">
                  <WordListSwap
                    texts={textContent.rotatingTexts}
                    mainClassName="px-2 sm:px-2 md:px-3 bg-primary text-white overflow-hidden sm:py-1 md:py-2 justify-center rounded-lg smooth-width-transition z-10"
                    staggerFrom="last"
                    loop
                    auto
                    splitBy="characters"
                    animatePresenceInitial
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    exit={{ y: "-120%" }}
                    staggerDuration={0.025}
                    splitLevelClassName="overflow-hidden pb-0"
                    elementLevelClassName="overflow-hidden pb-0"
                    transition={{ type: "spring", damping: 30, stiffness: 400 }}
                    rotationInterval={2500}
                  />
                </div>
              </div>
            </LayoutGroup>
          }
          subtitle={textContent.subtitle}
          subtitleClassName="pt-4 sm:pt-8 text-left sm:text-center"
          defaultView
        />

        {/* CTA button */}
        <div className="flex w-full justify-start sm:justify-center">
          <motion.div
            initial={{ opacity: 0, scale: 1 }}
            animate={{ opacity: [0, 1], scale: [1, 1.1, 1] }}
            transition={{ duration: 0.5 }}
          >
            <div className="mt-6 grid max-w-sm grid-cols-5 gap-3 sm:mt-0 sm:flex">
              <Button
                variant="primary-dark"
                size="default"
                className="col-span-3 text-white"
                onClick={() => router.push("/accounts/sign-up")}
              >
                <TypingAnimation makeTypos={false} className="text-md font-normal text-white">
                  {textContent.buttonText}
                </TypingAnimation>
                <ArrowRightIcon className="h-5 w-5 stroke-[1.5] text-white" />
              </Button>
              <Button
                variant="secondary"
                size="default"
                className="bg-accent-background hover:bg-accent col-span-2 border transition-colors duration-100"
                onClick={() => router.push("/contact")}
              >
                Get in Touch <ArrowRightIcon />
              </Button>
            </div>
          </motion.div>
        </div>
      </div>
      <div className="pt-20 pb-16 lg:pt-32">
        <SectionValidation />
      </div>
    </div>
  )
}

export default SectionHeader
