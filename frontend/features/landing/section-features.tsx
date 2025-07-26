import {
  MagnifyingGlassIcon,
  WindowIcon,
  ClipboardIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline"
import { UserSearchIcon, Bot } from "lucide-react"
import React, { useLayoutEffect, useState } from "react"
import Header from "./header/header"
import FeaturesMobile from "./features-mobile"
import { motion } from "motion/react"

const content: {
  icon: React.ElementType
  title: string
  description: string
}[] = [
  {
    icon: Bot,
    title: "Multiple Digital Twins",
    description:
      "Create different versions of yourself for different audiences. A/B test personalities, tones, and strategies across multiple accounts to find what converts best.",
  },
  {
    icon: CheckCircleIcon,
    title: "Complete Control",
    description:
      "Choose between full automation or approve every post. Set posting frequency, engagement levels, and personality traits with precision sliders.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Talk to Your Twin",
    description:
      "Chat directly with your AI twin to test responses, refine personality, and ensure it truly sounds like you. No credit card required to start.",
  },
  {
    icon: UserSearchIcon,
    title: "Smart Targeting",
    description:
      "AI analyzes your audience and engages with the right people at the right time. Build genuine connections that convert to customers.",
  },
  {
    icon: WindowIcon,
    title: "24/7 Brand Growth",
    description:
      "Your twins work around the clock across time zones. Wake up to new followers, leads, and opportunities generated while you sleep.",
  },
  {
    icon: ClipboardIcon,
    title: "Cross-Platform Deploy",
    description:
      "Launch on LinkedIn and X/Twitter simultaneously. Manage all your digital twins from one dashboard with unified analytics.",
  },
]

const SectionFeatures = () => {
  const [shouldAnimate, setShouldAnimate] = useState(false)

  useLayoutEffect(() => {
    const timer = setTimeout(() => {
      setShouldAnimate(true)
    }, 200)

    return () => clearTimeout(timer)
  }, [])

  return (
    <div
      id="features"
      className="z-10 flex w-full scroll-mt-20 flex-col items-center justify-center gap-8 px-4 py-16 pt-24 sm:mx-auto sm:max-w-screen-lg sm:gap-16 sm:py-24 sm:pt-28 md:py-32 md:pt-32 lg:py-24 lg:pt-24"
    >
      <div className="w-full px-0 text-center sm:px-6">
        <p className="mb-2 pb-2 text-left font-medium text-[#9153C5] sm:text-center">
          Platform Features
        </p>
        <Header
          title="Everything You Need to Scale"
          subtitle="Deploy swarms of digital twins that work together to amplify your reach and impact"
          size="xl"
          className="text-left sm:text-center"
          headingLevel="h2"
          defaultView={true}
        />
      </div>
      <FeaturesMobile />
      <div className="hidden w-full grid-cols-1 gap-10 sm:grid md:grid-cols-2 lg:grid-cols-3">
        {content.map((item, index) => {
          const animationProps = shouldAnimate
            ? {
                initial: { opacity: 0 },
                animate: { opacity: 1 },
                transition: { duration: 0.5, delay: index * 0.1 },
              }
            : {
                initial: { opacity: 1 },
                animate: { opacity: 1 },
              }

          return (
            <motion.div {...animationProps} key={index}>
              <div className="flex flex-row gap-2">
                <div className="h-fit w-fit">
                  {React.createElement(item.icon, {
                    className: `${
                      item.icon === Bot ? "w-6 h-6" : "w-5 h-5"
                    } stroke-[1.5] text-foreground`,
                  })}
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-md text-foreground font-medium">
                    {item.title}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {item.description}
                  </p>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}

export default SectionFeatures
