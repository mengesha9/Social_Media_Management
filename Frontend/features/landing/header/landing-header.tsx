"use client"

import React from "react"

import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { Button } from "@/components/ui/button"
import Header from "@/features/landing/header/header"
import { motion, LayoutGroup } from "motion/react"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import "@/styles/rotating-text-box.css"
import { useRouter } from "next/navigation"
import { BorderBeam } from "@/features/landing/components/border-beam"
import WordListSwap from "@/features/landing/components/word-list-swap"
import { Marquee } from "@/features/landing/components/marquee"
import Image from "next/image"

// Social media items for the marquee
const socialItems = [
  {
    name: "X",
    logo: "/branding/external/illustrations/x.svg",
    text: "Twitter",
  },
  {
    name: "Discord",
    logo: "/branding/external/illustrations/discord.svg",
    text: "Discord",
  },
  {
    name: "Instagram",
    logo: "/branding/external/illustrations/instagram.svg",
    text: "Instagram",
  },
  {
    name: "LinkedIn",
    logo: "/branding/external/illustrations/linkedin.svg",
    text: "LinkedIn",
  },
  {
    name: "Facebook",
    logo: "/branding/external/illustrations/facebook.svg",
    text: "Facebook",
  },
  {
    name: "Slack",
    logo: "/branding/external/illustrations/slack.svg",
    text: "Slack",
  },
]

// Social media card component
const SocialMediaCard = ({ logo, text }: { logo: string; text: string }) => {
  return (
    <div className="mx-2 flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-2 dark:border-neutral-800 dark:bg-neutral-900">
      <Image src={logo} alt="" width={20} height={20} className="h-5 w-5" />
      <span className="text-sm font-medium">{text}</span>
    </div>
  )
}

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
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-screen-md flex-col items-start justify-center gap-6 px-4 sm:min-h-[80vh] sm:items-center sm:justify-start sm:pt-[20vh] md:pt-[25vh] lg:justify-center lg:pt-0">
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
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
      <Header
        title={
          <>
            <LayoutGroup>
              <div className="flex w-full flex-col">
                <div className="font-regular mb-3 flex w-full justify-start overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight tracking-tight whitespace-nowrap text-neutral-900 sm:justify-center sm:text-center dark:text-neutral-100">
                  {textContent.heading1}
                </div>
                <div className="font-regular flex w-full flex-wrap justify-start gap-4 overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight sm:flex-nowrap sm:justify-center sm:text-center">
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
      <div className="relative mt-8 hidden w-full overflow-hidden md:inline-block">
        <div className="relative w-full overflow-hidden">
          <Marquee className="mb-2 w-fit [--duration:40s] md:mb-4">
            {socialItems.slice(0, socialItems.length / 2).map((item, i) => (
              <SocialMediaCard key={`social-top-${i}`} {...item} />
            ))}
          </Marquee>
          <Marquee reverse className="w-fit [--duration:40s]">
            {socialItems.slice(socialItems.length / 2).map((item, i) => (
              <SocialMediaCard key={`social-bottom-${i}`} {...item} />
            ))}
          </Marquee>
          <div className="from-background pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r"></div>
          <div className="from-background pointer-events-none absolute inset-y-0 right-0 w-1/4 bg-gradient-to-l"></div>
        </div>
      </div>
    </div>
  )
}

export default SectionHeader
