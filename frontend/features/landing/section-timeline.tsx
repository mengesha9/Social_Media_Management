"use client"

import React, { memo } from "react"
import { motion } from "motion/react"
import { CheckIcon } from "@heroicons/react/24/outline"

const timelineSteps = [
  {
    day: "Today",
    title: "Deploy",
    items: [
      "Create and train your AI digital persona with your unique voice and communication style",
      "Connect to LinkedIn and X for seamless multi-channel deployment",
      "Set your voice, personality, and goals to match your brand's authentic presence"
    ]
  },
  {
    day: "Day 7",
    title: "Refine & Observe",
    items: [
      "Each agent learns from your feedback and interactions to continuously improve its performance",
      "Fine-tune responses and engagement patterns to maximize audience connection and reach",
      "Watch authentic content generation improve daily with proprietary learning algorithms"
    ]
  },
  {
    day: "Day 30",
    title: "Grow",
    items: [
      "Fully trained agent knows your audience and creates perfectly targeted content every time",
      "Optimal posting times and engagement strategies based on real-time analytics and insights",
      "Consistent growth on autopilot across platforms while you focus on your core business"
    ]
  }
]

const SectionTimeline = memo(function SectionTimeline() {
  return (
    <section id="timeline" className="py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="flex flex-col items-center space-y-4 mb-12 text-center"
        >
          <h3 className="text-4xl font-medium tracking-tight sm:text-6xl md:text-6xl">
            From setup to growth in 30 days
          </h3>
          <p className="text-center text-muted-foreground sm:text-lg sm:max-w-2xl sm:mx-auto md:text-xl lg:mx-0 !leading-8">
            Deploy your digital persona and watch it learn, evolve, and grow your brand - all within a month.
          </p>
        </motion.div>

        <div className="w-full max-w-7xl mx-auto md:px-6 md:py-12">
          <div className="relative">
            {/* Desktop Timeline */}
            <div className="hidden md:block mb-16 px-4 md:px-12">
              <div className="flex justify-between mb-4">
                {timelineSteps.map((step) => (
                  <span key={step.day} className="text-m font-medium">
                    {step.day}
                  </span>
                ))}
              </div>
              <div className="px-2">
                <div className="relative h-2">
                  {/* Background line */}
                  <div className="absolute top-1/2 -translate-y-1/2 w-full h-[1px] bg-gray-300 dark:bg-gray-700"></div>
                  
                  {/* Animated progress line */}
                  <div className="absolute top-1/2 -translate-y-1/2 left-0 w-full h-[1px] overflow-hidden">
                    <motion.div
                      className="absolute top-0 h-[2px] w-[15%] rounded-full"
                      style={{
                        background: "linear-gradient(90deg, transparent 0%, rgba(147, 51, 234, 0.4) 20%, rgba(147, 51, 234, 0.8) 50%, rgba(255, 255, 255, 0.9) 60%, rgba(147, 51, 234, 0.8) 70%, rgba(147, 51, 234, 0.4) 90%, transparent 100%)",
                        filter: "blur(0.5px)",
                        boxShadow: "0 0 20px rgba(147, 51, 234, 1), 0 0 40px rgba(147, 51, 234, 0.8)",
                        willChange: 'left'
                      }}
                      initial={{ left: "-15%" }}
                      animate={{ 
                        left: "100%",
                      }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        repeatDelay: 3,
                        ease: "linear"
                      }}
                    />
                  </div>
                  
                  {/* Dots */}
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-gray-400 dark:bg-gray-500 z-10"></div>
                  <div className="absolute left-1/2 -translate-x-1/2 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-gray-400 dark:bg-gray-500 z-10"></div>
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-gray-400 dark:bg-gray-500 z-10"></div>
                </div>
              </div>
            </div>

            {/* Mobile Timeline */}
            <div className="md:hidden">
              <div className="relative pl-8">
                {/* Background line */}
                <div className="absolute left-3 top-6 h-[calc(100%-24px)] w-[1px] bg-gray-200 dark:bg-gray-700"></div>
                
                {/* Animated pulse line */}
                <div className="absolute left-3 top-6 h-[calc(100%-24px)] w-[1px] overflow-hidden">
                  <motion.div
                    className="absolute left-0 w-[2px] h-[15%] rounded-full"
                    style={{
                      background: "linear-gradient(180deg, transparent 0%, rgba(147, 51, 234, 0.4) 20%, rgba(147, 51, 234, 0.8) 50%, rgba(255, 255, 255, 0.9) 60%, rgba(147, 51, 234, 0.8) 70%, rgba(147, 51, 234, 0.4) 90%, transparent 100%)",
                      filter: "blur(0.5px)",
                      boxShadow: "0 0 20px rgba(147, 51, 234, 1), 0 0 40px rgba(147, 51, 234, 0.8)",
                      willChange: 'top'
                    }}
                    initial={{ top: "-15%" }}
                    animate={{ 
                      top: "100%",
                    }}
                    transition={{
                      duration: 0.8,
                      repeat: Infinity,
                      repeatDelay: 3,
                      ease: "linear"
                    }}
                  />
                </div>
                {timelineSteps.map((step, index) => (
                  <motion.div
                    key={step.day}
                    initial={{ opacity: 0, x: -20 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.05 }}
                    viewport={{ once: true }}
                    className={`${index < timelineSteps.length - 1 ? 'mb-8' : ''} relative rounded`}
                  >
                    <div className="absolute left-[-26px] top-[24px] w-3 h-3 rounded-full bg-gray-400 dark:bg-gray-500"></div>
                    <div className="mb-2 text-sm font-medium">{step.day}</div>
                    <div className="border bg-background text-card-foreground">
                      <div className="flex flex-col space-y-1.5 p-6">
                        <h3 className="text-lg font-medium leading-none tracking-tight mb-2">{step.title}</h3>
                      </div>
                      <div className="p-6 pt-0 space-y-4">
                        {step.items.map((item) => (
                          <div key={item} className="flex gap-2">
                            <CheckIcon className="h-5 w-5 text-primary flex-shrink-0" aria-hidden="true" />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Desktop Cards */}
            <div className="hidden md:grid md:grid-cols-3 gap-6">
              {timelineSteps.map((step, index) => (
                <motion.div
                  key={step.day}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="border bg-background text-card-foreground rounded-lg"
                >
                  <div className="flex flex-col space-y-1.5 p-6">
                    <h3 className="text-lg font-medium leading-none tracking-tight mb-2">{step.title}</h3>
                  </div>
                  <div className="p-6 pt-0 space-y-4">
                    {step.items.map((item) => (
                      <div key={item} className="flex gap-2">
                        <CheckIcon className="h-5 w-5 text-primary flex-shrink-0" aria-hidden="true" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
})

SectionTimeline.displayName = 'SectionTimeline'

export default SectionTimeline