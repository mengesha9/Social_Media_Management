import React from "react"
import { motion } from "motion/react"

import Header from "./header/header"
import Accordion from "@/components/custom/accordion"

const content = [
  {
    header: "What is Squib?",
    content:
      "Squib builds AI-powered digital twins that model human behavior to grow brands fully autonomously - automating content, engagement, and growth on X. Designed for businesses and brands, Squib streamlines outreach, optimizes engagement strategies, and provides real-time insights to drive growth and efficiency.",
  },
  {
    header: "Can I control the agents' actions?",
    content:
      "Yes! Squib's evaluation framework allows you to provide feedback on potential posts before they go live. Our post acceptance and rejection system ensures you have the final say - approve, revise, or reject any post before it's published. This way, you stay in control while we learn what you like/dislike so your agents get better over time.",
  },
  {
    header: "What types of agents do you offer?",
    content:
      "Squib currently operates on Twitter, building custom 1:1 agents for individuals and brands. Support for LinkedIn, Instagram, Facebook, Discord, and Reddit is in rapid development.",
  },
  {
    header: "How does pricing work?",
    content:
      "We offer two pricing tiers based on your business needs: monthly and enterprise. For the monthly plan, Squib's AI developers will research, develop, iterate and fine-tune your agent to be an exact replica of your brand. Reach out to us at hi@heysquib.com to get started. For the enterprise plan, we offer custom pricing tailored to large-scale teams with advanced needs.",
  },
  {
    header: "How can I track my agents?",
    content:
      "Squib provides detailed analytics and performance dashboards for all agents. You can monitor key metrics, including post performance, engagement, and customization options. Also on the dashboard, you can see the agent's current status, potential posts, and more.",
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
