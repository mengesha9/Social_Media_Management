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

const SectionHeader: React.FC = () => {
  const router = useRouter()
  const [shouldAnimate, setShouldAnimate] = useState(false)

  useLayoutEffect(() => {
    const timer = setTimeout(() => {
      setShouldAnimate(true)
    }, 100)

    return () => clearTimeout(timer)
  }, [])

  const textContent = {
    shimmerButton: "Start Automating in 60 Seconds",
    heading1: "Your AI Twin for Twitter",
    heading2: "Always",
    rotatingTexts: [
      "Posting",
      "Liking",
      "Commenting",
      "Replying",
      "Interacting",
      "Messaging",
      "Growing",
    ],
    subtitle:
      "Boost your Twitter presence with Squib's AI Agents. Our AI engineers build you a custom 1:1 digital twin that automates brand growth and engagement on social media.",
    buttonText: "Deploy Your Agent Now",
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

  const ctaButtonProps = shouldAnimate
    ? {
        initial: { opacity: 0, scale: 1 },
        animate: { opacity: [0, 1], scale: [1, 1.1, 1] },
        transition: { duration: 0.5 },
      }
    : {
        initial: { opacity: 1, scale: 1 },
        animate: { opacity: 1, scale: 1 },
      }

  return (
    <div className="flex w-full flex-col">
      <div className="mx-auto flex w-full max-w-screen-md flex-col items-start justify-center gap-6 px-4 pt-24 sm:items-center sm:justify-start sm:px-6 lg:justify-center lg:px-8">
        {/* shimmer button */}
        <motion.div
          {...shimmerButtonProps}
          className="flex w-full justify-start sm:justify-center"
        >
          <Button
            variant="outline"
            size="default"
            className="hover:bg-background relative z-10 cursor-default overflow-hidden text-sm hover:shadow-md sm:text-base"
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

        {/* main title + rotating */}
        <Header
          title={
            <LayoutGroup>
              <div className="flex w-full flex-col">
                <div className="font-regular mb-2 flex w-full justify-start overflow-hidden text-left text-[clamp(1.25rem,6vw,3rem)] leading-tight tracking-tight whitespace-nowrap text-neutral-900 sm:justify-center sm:text-center sm:text-[clamp(1.5rem,8vw,4rem)] dark:text-neutral-100">
                  {textContent.heading1}
                </div>
                <div className="font-regular flex w-full flex-wrap justify-start gap-4 overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight sm:flex-nowrap sm:justify-center sm:text-center">
                  {shouldAnimate ? (
                    <WordListSwap
                      texts={textContent.rotatingTexts}
                      mainClassName="px-2 sm:px-2 md:px-3 bg-[#9153c5] text-white overflow-hidden sm:py-1 md:py-2 justify-center rounded-lg smooth-width-transition z-10"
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
                      transition={{
                        type: "spring",
                        damping: 30,
                        stiffness: 400,
                      }}
                      rotationInterval={2000}
                    />
                  ) : (
                    <span className="z-10 justify-center overflow-hidden rounded-lg bg-[#9153c5] px-2 text-white sm:px-2 sm:py-1 md:px-3 md:py-2">
                      {textContent.rotatingTexts[0]}
                    </span>
                  )}
                </div>
              </div>
            </LayoutGroup>
          }
          subtitle={textContent.subtitle}
          subtitleClassName="pt-4 sm:pt-8 text-left sm:text-center"
          defaultView={true}
        />

        {/* CTA button */}
        <div className="flex w-full justify-start sm:justify-center">
          <motion.div {...ctaButtonProps}>
            <div className="mt-6 grid max-w-sm grid-cols-5 gap-3 sm:mt-0 sm:flex">
              <Button
                variant="primary"
                size="default"
                className="col-span-3"
                onClick={() => router.push("/accounts/sign-up")}
              >
                {shouldAnimate ? (
                  <TypingAnimation
                    makeTypos={false}
                    className="text-md font-normal text-white"
                  >
                    {textContent.buttonText}
                  </TypingAnimation>
                ) : (
                  <span className="text-md font-normal text-white">
                    {textContent.buttonText}
                  </span>
                )}
                <ArrowRightIcon className="h-5 w-5 stroke-[1.5]" />
              </Button>
              <Button
                variant="outline"
                size="default"
                className="col-span-2"
                onClick={() => router.push("/contact")}
              >
                Get in touch <ArrowRightIcon />
              </Button>
            </div>
          </motion.div>
        </div>

        {/* social strip: hidden on xs, appears from sm up and centered */}
        {/* <div className="mt-8 hidden w-full justify-center sm:flex">
          <div className="relative w-full max-w-[600px] overflow-hidden">
            <Marquee className="mb-4 [--duration:40s]">
              {socialItems.slice(0, socialItems.length / 2).map((item, i) => (
                <SocialMediaCard key={i} {...item} />
              ))}
            </Marquee>
            <Marquee reverse className="w-fit [--duration:40s]">
              {socialItems.slice(socialItems.length / 2).map((item, i) => (
                <SocialMediaCard key={i} {...item} />
              ))}
            </Marquee>
            <div className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l" />
          </div>
        </div> */}
      </div>
      <div className="pt-20 pb-16 lg:pt-32">
        <SectionValidation />
      </div>
    </div>
  )
}

export default SectionHeader
