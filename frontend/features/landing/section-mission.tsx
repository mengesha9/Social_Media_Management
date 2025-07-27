"use client"

import { motion } from "motion/react"
import React from "react"
import { ClockIcon, UserGroupIcon, SparklesIcon } from "@heroicons/react/24/outline"

const SectionMission: React.FC = () => {
  return (
    <section className="relative w-full py-12 sm:py-16 lg:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="mb-12"
        >
          <span className="text-primary font-medium text-sm sm:text-base">Our Mission</span>
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight md:text-5xl lg:text-6xl mt-2 mb-3 sm:mb-4">
            The Behavior Shift No One Sees Coming
          </h2>
          <div className="max-w-3xl">
            <p className="text-muted-foreground text-base sm:text-lg md:text-xl !leading-7 sm:!leading-8">
              Every knowledge worker loses 6+ hours weekly to social media management. Not by choice – but because 
              ignoring it means losing deals, becoming out of sync with customers, and neglecting the modern way of marketing.
            </p>
            <p className="mt-4 text-muted-foreground text-base sm:text-lg md:text-xl !leading-7 sm:!leading-8">
              This isn't about posting. It's about the 200+ micro-decisions weekly: when to engage, how to respond, 
              which conversations matter. The kind of nuanced judgment that scheduling tools can't handle.
            </p>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ duration: 0.6, staggerChildren: 0.1 }}
          viewport={{ once: true }}
          className="grid grid-cols-1 gap-6 sm:grid-cols-3"
        >
          {[
            {
              icon: ClockIcon,
              title: "Time Lost",
              description: "6+ hours weekly spent on social media management that could be used for high-value tasks"
            },
            {
              icon: UserGroupIcon,
              title: "Cost Burden",
              description: "$70,000 annually for an average social media manager - a cost many can't afford"
            },
            {
              icon: SparklesIcon,
              title: "Authenticity Gap",
              description: "Agencies are inauthentic, so founders grind through it themselves, bleeding time from their expertise"
            }
          ].map((item, index) => (
            <motion.div
              key={item.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.5, 
                delay: index * 0.1,
                ease: "easeOut"
              }}
              viewport={{ once: true }}
              className="relative bg-muted/30 hover:bg-muted/50 hover:shadow-md rounded-lg border border-border overflow-hidden transition-all duration-200"
            >
              <article className="p-6 sm:p-8">
                <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary/10 mb-4">
                  {React.createElement(item.icon, {
                    className: "h-6 w-6 text-primary"
                  })}
                </div>
                <h3 className="text-lg sm:text-xl font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground text-sm sm:text-base !leading-relaxed">
                  {item.description}
                </p>
              </article>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

export default SectionMission