"use client"

import { Button } from "@/components/ui/button"
import { BorderBeam } from "@/features/landing/components/border-beam"
import { Marquee } from "@/features/landing/components/marquee"
import WordListSwap from "@/features/landing/components/word-list-swap"
import Header from "@/features/landing/header/header"
import { TypingAnimation } from "@/features/landing/header/typing-animation"
import "@/styles/rotating-text-box.css"
import { ArrowRightIcon } from "@heroicons/react/24/outline"
import { LayoutGroup, motion } from "motion/react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import React from "react"
import SectionValidation from "../section-validation"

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
    logo: "/branding/external/illustrations/Slack.svg",
    text: "Slack",
  },
]

const SocialMediaCard = ({ logo, text }: { logo: string; text: string }) => (
  <div className="mx-2 flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-2 dark:border-neutral-800 dark:bg-neutral-900">
    <Image src={logo} alt={text} width={20} height={20} className="h-5 w-5" />
    <span className="text-sm font-medium">{text}</span>
  </div>
)

const SectionHeader: React.FC = () => {
  const router = useRouter()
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

  return (
    <div className="flex w-full flex-col">
      <div className="mx-auto flex w-full max-w-screen-md flex-col items-start justify-center gap-6 px-4 pt-24 sm:items-center sm:justify-start sm:px-6 lg:justify-center lg:px-8">
        {/* <div className="mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-screen-md flex-col items-start justify-center gap-6 px-4 sm:min-h-[80vh] sm:items-center sm:justify-start sm:px-6 sm:pt-[20vh] md:pt-[25vh] lg:justify-center lg:px-8 lg:pt-0"> */}
        {/* shimmer button */}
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

        {/* main title + rotating */}
        <Header
          title={
            <LayoutGroup>
              <div className="flex w-full flex-col">
                <div className="font-regular mb-2 flex w-full justify-start overflow-hidden text-left text-[clamp(1.25rem,6vw,3rem)] leading-tight tracking-tight whitespace-nowrap text-neutral-900 sm:justify-center sm:text-center sm:text-[clamp(1.5rem,8vw,4rem)] dark:text-neutral-100">
                  {textContent.heading1}
                </div>
                <div className="font-regular flex w-full flex-wrap justify-start gap-4 overflow-hidden text-left text-[clamp(1.5rem,8vw,4rem)] leading-tight sm:flex-nowrap sm:justify-center sm:text-center">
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
                    transition={{ type: "spring", damping: 30, stiffness: 400 }}
                    rotationInterval={2000}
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
                variant="primary"
                size="default"
                disabled
                className="col-span-3"
                onClick={() => router.push("/accounts/sign-up")}
              >
                <TypingAnimation
                  makeTypos={false}
                  className="text-md font-normal text-white"
                >
                  {textContent.buttonText}
                </TypingAnimation>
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
