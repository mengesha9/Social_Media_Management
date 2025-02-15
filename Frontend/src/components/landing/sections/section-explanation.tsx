import Image from "next/image"
import React from "react"
import Header from "../ui/header"
import { motion } from "motion/react"

const content: {
  title: string
  description: string
}[] = [
  {
    title: "What does the AI agent do?",
    description:
      "Our application enables you to create smart social media agents that craft, schedule, and post platform-specific content. These agents adapt to your objectives, ensuring consistent engagement and optimized performance across your chosen platform.",
  },
  {
    title: "How can I monitor my AI agents?",
    description:
      "Monitor your agents with detailed dashboards that track post engagement, scheduling consistency, and performance trends. Easily manage activities, analyze results, and refine strategies to ensure your social media efforts achieve maximum impact.",
  },
]

const SectionExplanation = () => {
  return (
    <div className="relative flex flex-col gap-8 sm:gap-12 items-center w-full max-w-screen-lg mx-auto px-4 z-10">
      <Header
        title="Discover the Ultimate Tool to Revolutionize Your Business Operations
        with Unmatched Efficiency and Innovation"
        size="lg"
      />
      <div className="w-full hidden sm:block">
        <Image
          src="/branding/internal/landing/desktop-preview.png"
          alt="Explanation"
          width={3793}
          height={2195}
        />
      </div>
      <div className="flex flex-col gap-6 sm:flex-row sm:gap-8 max-w-screen-md">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            key={index}
          >
            <div className="flex flex-col gap-2">
              <h6 className="text-base font-medium text-gray-950">
                {item.title}
              </h6>
              <p className="text-sm text-gray-600">{item.description}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  )
}

export default SectionExplanation
