import React from "react"
import { motion } from "motion/react"

import Header from "../ui/header"
import Accordion from "./ui/accordion"

const content = [
  {
    header: "What is Squib?",
    content:
      "Squib is an AI-driven platform that automates social media engagement, lead generation, and data intelligence through a network of autonomous agents. Designed for businesses and brands, Squib streamlines outreach, optimizes engagement strategies, and provides real-time insights to drive growth and efficiency.",
  },
  {
    header: "Can I control the agent's actions?",
    content:
      "Yes! Squib’s evaluation framework allows you to provide feedback on potential posts before they go live. Our post acceptance and rejection system ensures you have the final say - approve, revise, or reject any post before it’s published. This way, you stay in control while we learn what you like/dislike so your agents get better over time.",
  },
  {
    header: "What types of agents do you offer?",
    content:
      "Squib offers a variety of AI agents, including social media agents (X, Instagram, LinkedIn, Facebook, Discord, and Reddit) for automated engagement, lead generation agents to funnel customer data and optimize outreach, data intelligence agents for competitor analysis and market insights.",
  },
  {
    header: "How does pricing work?",
    content:
      "We offer two pricing tiers based on your business needs, hourly or monthly. For the hourly plan, each agent is billed $17 per hour and capped at 40 hours per week. For the monthly plan, each agent is priced individually at $2k per month and unlocked to run 24/7. Each plan is designed so you can scale your agent count based on your needs.",
  },
  {
    header: "How can I track my agents?",
    content:
      "Squib provides detailed analytics and performance dashboards for all agents. You can monitor key metrics, including engagement, demographic data, and customer sentiment.",
  },
  {
    header: "What kind of support do you offer?",
    content:
      "We provide priority support via email and free integration onboarding, along with detailed knowledge resources, tutorials, and guides to help you get the most out of Squib.",
  },
]

const SectionQuestions = () => {
  return (
    <div className="flex flex-col gap-8 sm:gap-12 items-center w-full max-w-screen-lg mx-auto px-4 z-10 pb-12">
      <Header title="Frequently Asked Questions" size="xl" defaultView />
      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-screen-md mx-auto">
        <div className="flex flex-col gap-4 w-full">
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
