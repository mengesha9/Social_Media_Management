"use client"

import React from "react"

import { ArrowRightIcon } from "@heroicons/react/24/outline"

// import Badge from "@/components/landing/ui/badge"
import Button from "../ui/button"
import Header from "../ui/header"
import { ShimmerButton } from "@/components/magicui/shimmer-button"
import { motion } from "motion/react"
import { TypingAnimation } from "@/components/ui/typing-animation"

const SectionHeader = () => {
  return (
    <div className="flex flex-col gap-8 items-start h-screen pt-48 sm:h-auto sm:pb-24 lg:pb-0 sm:items-center px-4 max-w-screen-md sm:mx-auto">
      <div id="hero" className="absolute -top-20 left-0 w-10 h-10 z-50" />
      <motion.div
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <ShimmerButton
          className="bg-white text-sm text-gray-700 border border-gray-200/80 shadow-sm z-10"
          background="#ffffff"
          shimmerColor="#6E43DC"
          shimmerSize="0.08em"
        >
          GTM Agent Ecosystem
        </ShimmerButton>
      </motion.div>
      <Header
        title="AI Agents for Business Operations"
        subtitle="Industry leading platform building AI agents for every part of the
        operations stack - from social media and interviews to data scraping and
        sales calls"
        defaultView
      />
      <div className="flex flex-row items-center justify-start sm:justify-center w-full">
        <motion.div
          initial={{ opacity: 0, scale: 1 }}
          animate={{
            opacity: [0, 1],
            scale: [1, 1.1, 1],
          }}
          transition={{ duration: 0.5 }}
        >
          <Button
            variant="primary"
            size="md"
            icon={ArrowRightIcon}
            hoverEffect={false}
          >
            Build your AI team
          </Button>
        </motion.div>
      </div>
      <TypingAnimation
        duration={20}
        className="text-sm font-normal text-gray-700"
      >
        Powering thousands of engineers building reliable agents
      </TypingAnimation>
    </div>
  )
}

export default SectionHeader
