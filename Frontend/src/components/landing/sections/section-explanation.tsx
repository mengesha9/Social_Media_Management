import Image from "next/image"
import React from "react"
import Header from "../ui/header"
import { motion } from "motion/react"

const content: {
  title: string
  description: string
}[] = [
  {
    title: "How do Agent Swarms work?",
    description:
      "Squib Agent Swarms are a network of agents that operate across multiple platforms, working together to effectively listen and engage with your audience",
  },
  {
    title: "How does content automation work?",
    description:
      "AI agents automatically create and post content across platforms by digitally cloning your brand's voice and knowledge for industry-leading, scalable growth",
  },
]

const SectionExplanation = () => {
  return (
    <div className="relative flex flex-col gap-8 sm:gap-12 items-center w-full max-w-screen-lg mx-auto px-4 z-10">
      <Header
        title="Automated Brand Engagement on Multiple Platforms"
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
      <div className="flex flex-col gap-6 sm:flex-row sm:gap-8 max-w-screen-md mx-auto text-left justify-center">
        {content.map((item, index) => (
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: index * 0.1 }}
            key={index}
            className="flex-1 max-w-[400px]"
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
