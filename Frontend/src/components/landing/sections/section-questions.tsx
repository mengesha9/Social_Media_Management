import React from "react"
import { motion } from "motion/react"

import Header from "../ui/header"
import Accordion from "./ui/accordion"

const content = [
  {
    header: "What is Squib?",
    content:
      "Squib is an intelligent platform that helps you manage and analyze your data more effectively. It combines powerful analytics with an intuitive interface to make data management simple and efficient.",
  },
  {
    header: "How do I get started?",
    content:
      "Getting started with Squib is easy. Simply sign up for an account, connect your data sources, and our platform will guide you through the setup process. We offer comprehensive onboarding support to ensure you're up and running quickly.",
  },
  {
    header: "What kind of support do you offer?",
    content:
      "We provide 24/7 customer support through multiple channels including email, chat, and phone. Our dedicated support team is always ready to help you with any headers or technical issues you may encounter.",
  },
  {
    header: "Is my data secure?",
    content:
      "Yes, we take data security very seriously. We use industry-standard encryption protocols, regular security audits, and maintain strict data protection policies to ensure your information is always safe and secure.",
  },
  {
    header: "Can I integrate Squib with other tools?",
    content:
      "Yes, Squib offers extensive integration capabilities with popular tools and platforms. We provide APIs and pre-built connectors for seamless integration with your existing workflow.",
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
