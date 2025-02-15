"use client"

import React, { useState } from "react"
import Button from "../../ui/button"
import {
  ChatBubbleLeftRightIcon,
  ClockIcon,
  LightBulbIcon,
  RectangleStackIcon,
  SpeakerWaveIcon,
  WindowIcon,
} from "@heroicons/react/24/outline"
import { motion } from "framer-motion"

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

const FeaturesMobile = () => {
  const [showMore, setShowMore] = useState(false)

  const handleShowMore = () => {
    setShowMore((prev) => !prev)
  }

  return (
    <div className="flex flex-col gap-8 sm:hidden">
      <div className="grid grid-cols-1 gap-10">
        {content.slice(0, showMore ? content.length : 3).map((item, index) => (
          <motion.div
            key={index}
            className="flex flex-col gap-2"
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.25 }}
          >
            <div className="flex flex-row items-center gap-2">
              <div className="w-fit h-fit">
                {React.createElement(item.icon, {
                  className: "w-5 h-5 stroke-[1.5] text-gray-950",
                })}
              </div>
              <h6 className="text-md font-medium text-gray-950">
                {item.title}
              </h6>
            </div>
            <p className="text-sm text-gray-600">{item.description}</p>
          </motion.div>
        ))}
      </div>
      <Button
        variant="outline"
        size="xs"
        hoverEffect={false}
        className="w-fit"
        onClick={handleShowMore}
      >
        {showMore ? "View Less" : "View All Features"}
      </Button>
    </div>
  )
}

export default FeaturesMobile
