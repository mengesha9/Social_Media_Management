import {
  ChatBubbleLeftRightIcon,
  ClockIcon,
  LightBulbIcon,
  RectangleStackIcon,
  SpeakerWaveIcon,
  WindowIcon,
} from "@heroicons/react/24/outline"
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
    icon: LightBulbIcon,
    title: "Build Social Media Agents",
    description:
      "Easily create intelligent agents for your favorite platforms. Tailor them to reflect your brand and manage your online presence effortlessly.",
  },
  {
    icon: SpeakerWaveIcon,
    title: "Customize Agent Behavior",
    description:
      "Fine-tune your agents' posting style, tone, and schedule. Make them work exactly how you want for your unique strategy.",
  },
  {
    icon: ChatBubbleLeftRightIcon,
    title: "Control Posts",
    description:
      "Approve or decline post requests from your agents. Maintain full control to ensure every post aligns with your standards.",
  },
  {
    icon: RectangleStackIcon,
    title: "Use Marketing Templates",
    description:
      "Choose from ready-made templates to streamline campaigns. Create consistent, high-quality posts with minimal effort.",
  },
  {
    icon: WindowIcon,
    title: "Track Trends",
    description:
      "Analyze trending topics and competitors to plan strategic posts. Stay relevant and ahead on every platform.",
  },
  {
    icon: ClockIcon,
    title: "Save Time",
    description:
      "Simplify managing multiple platforms with one tool. Stay active and consistent while your agents handle the work.",
  },
]

const SectionFeatures = () => {
  return (
    <div className="flex flex-col gap-8 sm:gap-16 w-full sm:max-w-screen-lg sm:mx-auto px-4 z-10">
      <Header
        title="Operational features"
        subtitle="Elevate your social media strategy"
        size="xl"
      />
      <FeaturesMobile />
      <div className="hidden sm:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            key={index}
          >
            <div className="flex flex-row gap-2">
              <div className="w-fit h-fit">
                {React.createElement(item.icon, {
                  className: "w-5 h-5 stroke-[1.5] text-gray-950",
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
