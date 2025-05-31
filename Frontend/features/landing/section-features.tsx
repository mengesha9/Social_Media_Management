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
    title: "Any Funnel and CTA",
    description:
      "We build each agent with a purpose - drive more demos booked, more sign ups, more sales, etc. Your digital twin will drive traffic down the funnel.",
  },
  {
    icon: CheckCircleIcon,
    title: "Approve Before Posted",
    description:
      "Use our proprietary evaluation framework to select your preferred posting styles. Review and approve posts before they go live on our platform.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Trend Analysis",
    description:
      "Track emerging Twitter trends, viral content patterns, and shifting customer behaviors across platforms in real time. Agents use this data to refine posting strategies to stay ahead of the curve.",
  },
  {
    icon: UserSearchIcon,
    title: "Know Your Audience",
    description:
      "Our proprietary social engine guides your digital twin to engage with the right content at the right time, skipping the noise.",
  },
  {
    icon: WindowIcon,
    title: "Templates",
    description:
      "Select from pre-trained agent templates designed for specific industries or online personas. Tailor your posts based on a selection that fits your brand's style and goals.",
  },
  {
    icon: ClipboardIcon,
    title: "Mirror Competitors",
    description:
      "Provide the names of your top competitors, and we'll scrape their social media posting styles. Use these insights to emulate their success and enhance your own strategy.",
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
          Effortless Growth
        </p>
        <Header
          title="Features That Drive Growth"
          subtitle="A deeper dive into Persona by Squib"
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
