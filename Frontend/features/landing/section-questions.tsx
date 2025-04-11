import React from "react"
import { motion } from "motion/react"

import Header from "./header/header"
import Accordion from "@/components/custom/accordion"

const content = [
  {
    header: "What is Squib?",
    content:
      "Squib is an AI-driven platform that automates social media engagement, lead generation, and data intelligence through a network of autonomous agents. Designed for businesses and brands, Squib streamlines outreach, optimizes engagement strategies, and provides real-time insights to drive growth and efficiency.",
  },
  {
    header: "Can I control the agents' actions?",
    content:
      "Yes! Squib's evaluation framework allows you to provide feedback on potential posts before they go live. Our post acceptance and rejection system ensures you have the final say - approve, revise, or reject any post before it's published. This way, you stay in control while we learn what you like/dislike so your agents get better over time.",
  },
  {
    header: "What types of agents do you offer?",
    content:
      "Squib currently operates on Twitter, offering automated brand growth and lead generation. Support for LinkedIn, Instagram, Facebook, Discord, and Reddit is in development.",
  },
  {
    header: "How does pricing work?",
    content:
      "We offer three pricing tiers based on your business needs: hourly, monthly and enterprise. For the hourly plan, you are billed $50 per month, plus $17 per hour while your agent is running. For the monthly plan, the first agent is priced at $2,000 per month, with each additional agent at $750 per month. For the enterprise plan, we offer custom pricing tailored to large-scale teams with advanced needs.",
  },
  {
    header: "How can I track my agents?",
    content:
      "Squib provides detailed analytics and performance dashboards for all agents. You can monitor key metrics, including engagement, demographic data, and customer sentiment. Also on the dashboard, you can see the agent's current status, potential posts, and more.",
  },
  {
    header: "What kind of support do you offer?",
    content:
      "We provide priority support via email and free integration onboarding, along with detailed knowledge resources, tutorials, and guides to help you get the most out of Squib.",
  },
]

const SectionQuestions = () => {
  return (
    <div className="z-10 mx-auto flex w-full max-w-screen-lg flex-col items-center gap-8 px-4 pb-12 sm:gap-12">
      <Header title="Frequently Asked Questions" size="xl" defaultView />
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
