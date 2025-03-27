import {
  MagnifyingGlassIcon,
  WindowIcon,
  ClipboardIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline"
import { UserSearchIcon, Bot } from "lucide-react"
import React from "react"
import Header from "../ui/header"
import FeaturesMobile from "./ui/features-mobile"
import { motion } from "motion/react"

const content: {
  icon: React.ElementType
  title: string
  description: string
}[] = [
  {
    icon: Bot,
    title: "Agent Swarms",
    description:
      "Deploy a network of AI agents that automates multi-channel interactions, scaling personalized outreach and optimizing engagement strategies.",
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
      "Gain deep insights into audience sentiment, interactions, demographic trends, and location data. Use this data to improve your sales pipeline and customer journey.",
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
  return (
    <div className="flex flex-col gap-8 sm:gap-16 w-full sm:max-w-screen-lg sm:mx-auto px-4 z-10 pt-12 sm:pt-16 md:pt-24 lg:pt-24 pb-8 sm:pb-16 md:pb-24 lg:pb-24">
      <Header
        title="Features That Drive Growth"
        subtitle="A deeper dive into Agents by Squib"
        size="xl"
      />
      <FeaturesMobile />
      <div className="hidden sm:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            key={index}
          >
            <div className="flex flex-row gap-2">
              <div className="w-fit h-fit">
                {React.createElement(item.icon, {
                  className: `${item.icon === Bot ? "w-6 h-6" : "w-5 h-5"} stroke-[1.5] text-gray-950`,
                })}
              </div>
              <div className="flex flex-col gap-2">
                <h6 className="text-md font-medium text-gray-950">
                  {item.title}
                </h6>
                <p className="text-sm text-gray-600">{item.description}</p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export default SectionFeatures
