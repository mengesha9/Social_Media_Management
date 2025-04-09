"use client"

import React, { useState } from "react"
import HeaderButton from "./ui/header-button"
import {
  ClipboardIcon,
  WindowIcon,
  MagnifyingGlassIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline"
import { UserSearchIcon, Bot } from "lucide-react"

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

const FeaturesMobile = () => {
  const [showMore, setShowMore] = useState(false)

  const handleShowMore = () => {
    setShowMore((prev) => !prev)
  }

  return (
    <div className="flex flex-col gap-8 pb-12 sm:hidden">
      <div className="grid grid-cols-1 gap-10">
        {content.slice(0, showMore ? content.length : 3).map((item, index) => (
          <div key={index} className="flex flex-col gap-2">
            <div className="flex flex-row items-center gap-2">
              <div className="h-fit w-fit">
                {React.createElement(item.icon, {
                  className: "w-5 h-5 stroke-[1.5] text-foreground",
                })}
              </div>
              <h6 className="text-md text-foreground font-medium">
                {item.title}
              </h6>
            </div>
            <p className="text-muted-foreground text-sm">{item.description}</p>
          </div>
        ))}
      </div>
      <HeaderButton
        variant="outline"
        size="xs"
        hoverEffect={false}
        className="w-fit"
        onClick={handleShowMore}
      >
        {showMore ? "View Less" : "View All Features"}
      </HeaderButton>
    </div>
  )
}

export default FeaturesMobile
