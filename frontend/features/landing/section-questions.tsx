import React from "react"
import { motion } from "motion/react"

import Header from "./header/header"
import Accordion from "@/components/custom/accordion"

const content = [
  {
    header: "What is Squib?",
    content:
      "Squib is an agency platform that helps you manage multiple client social media accounts by creating AI-powered digital personas that authentically represent each client's brand voice and automatically grow their presence on LinkedIn and Twitter.",
  },
  {
    header: "Can I control the agents' actions?",
    content:
      "Absolutely - you have full control with agency-grade tools that let you set posting schedules, engagement parameters, and brand guidelines, plus you can choose between full client approval workflows or autonomous operation based on what works best for each client.",
  },
  {
    header: "What types of agents do you offer?",
    content:
      "We specialize in AI digital personas that are trained specifically for each of your clients - they learn your client's unique voice, industry expertise, and communication style to create authentic content and engage with their target audience 24/7.",
  },
  {
    header: "How does pricing work?",
    content:
      "We offer two pricing tiers based on your business needs: standard and pro. For the most recent pricing, please visit our pricing page.",
  },
  {
    header: "How can I track my agents?",
    content:
      "You get comprehensive analytics through agent-specific dashboards that show posts, engagements, growth metrics, and performance data, plus you can generate weekly reports that are automatically delivered to your clients' inboxes.",
  },
  {
    header: "What kind of support do you offer?",
    content:
      "We provide priority support via slack, and email. Reach out to us at hi@heysquib.com or send us a DM on X or LinkedIn.",
  },
]

const SectionQuestions = () => {
  return (
    <div className="z-10 mx-auto flex w-full max-w-screen-lg flex-col items-center gap-8 px-4 pb-12 sm:gap-12">
      <Header
        title="Frequently Asked Questions"
        size="xl"
        defaultView
        headingLevel="h2"
      />
      <div className="mx-auto flex w-full max-w-screen-md flex-col gap-4 sm:flex-row">
        <div className="flex w-full flex-col gap-4">
          {content.map((item, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: index * 0.1 }}
            >
              <Accordion header={item.header} content={item.content} />
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  )
}

export default SectionQuestions
