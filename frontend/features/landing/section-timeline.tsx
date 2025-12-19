"use client"

import { CheckIcon } from "@heroicons/react/24/outline"
import { motion } from "motion/react"
import { memo } from "react"

const timelineSteps = [
  {
    day: "Today",
    title: "Deploy",
    items: [
      "Create and train your AI digital persona with your unique voice and communication style",
      "Connect to LinkedIn and X for seamless multi-channel deployment",
      "Set your voice, personality, and goals to match your brand's authentic presence",
    ],
  },
  {
    day: "Day 7",
    title: "Refine & Observe",
    items: [
      "Each agent learns from your feedback and interactions to continuously improve its performance",
      "Fine-tune responses and engagement patterns to maximize audience connection and reach",
      "Watch authentic content generation improve daily with proprietary learning algorithms",
    ],
  },
  {
    day: "Day 30",
    title: "Grow",
    items: [
      "Fully trained agent knows your audience and creates perfectly targeted content every time",
      "Optimal posting times and engagement strategies based on real-time analytics and insights",
      "Consistent growth on autopilot across platforms while you focus on your core business",
    ],
  },
]

const SectionTimeline = memo(function SectionTimeline() {
  return (
    <section id="timeline" className="py-16 lg:py-24">
      <div className="mx-auto flex max-w-7xl flex-col items-center px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="mb-12 flex flex-col items-center space-y-4 text-center"
        >
          <h2 className="text-foreground text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
            From setup to growth in 30 days
          </h2>
          <p className="text-muted-foreground text-center text-sm leading-relaxed sm:mx-auto sm:max-w-2xl sm:text-base md:text-lg lg:mx-0">
            Deploy your digital persona and watch it learn, evolve, and grow your brand - all within
            a month.
          </p>
        </motion.div>

        <div className="mx-auto w-full max-w-7xl md:px-6 md:py-12">
          <div className="relative">
            {/* Desktop Timeline */}
            <div className="mb-16 hidden px-4 md:block md:px-12">
              <div className="mb-4 flex justify-between">
                {timelineSteps.map((step) => (
                  <span key={step.day} className="text-m font-medium">
                    {step.day}
                  </span>
                ))}
              </div>
              <div className="px-2">
                <div className="relative h-2">
                  {/* Background line */}
                  <div className="absolute top-1/2 h-[1px] w-full -translate-y-1/2 bg-gray-300 dark:bg-gray-700"></div>

                  {/* Animated progress line */}
                  <div className="absolute top-1/2 left-0 h-[1px] w-full -translate-y-1/2 overflow-hidden">
                    <motion.div
                      className="absolute top-0 h-[2px] w-[15%] rounded-full"
                      style={{
                        background:
                          "linear-gradient(90deg, transparent 0%, rgba(147, 51, 234, 0.4) 20%, rgba(147, 51, 234, 0.8) 50%, rgba(255, 255, 255, 0.9) 60%, rgba(147, 51, 234, 0.8) 70%, rgba(147, 51, 234, 0.4) 90%, transparent 100%)",
                        filter: "blur(0.5px)",
                        boxShadow:
                          "0 0 20px rgba(147, 51, 234, 1), 0 0 40px rgba(147, 51, 234, 0.8)",
                        willChange: "left",
                      }}
                      initial={{ left: "-15%" }}
                      animate={{
                        left: "100%",
                      }}
                      transition={{
                        duration: 0.8,
                        repeat: Infinity,
                        repeatDelay: 3,
                        ease: "linear",
                      }}
                    />
                  </div>

                  {/* Dots */}
                  <div className="absolute top-1/2 left-0 z-10 h-3 w-3 -translate-y-1/2 rounded-full bg-gray-400 dark:bg-gray-500"></div>
                  <div className="absolute top-1/2 left-1/2 z-10 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gray-400 dark:bg-gray-500"></div>
                  <div className="absolute top-1/2 right-0 z-10 h-3 w-3 -translate-y-1/2 rounded-full bg-gray-400 dark:bg-gray-500"></div>
                </div>
              </div>
            </div>

            {/* Mobile Timeline */}
            <div className="md:hidden">
              <div className="relative pl-8">
                {/* Background line */}
                <div className="absolute top-6 left-3 h-[calc(100%-24px)] w-[1px] bg-gray-200 dark:bg-gray-700"></div>

                {/* Animated pulse line */}
                <div className="absolute top-6 left-3 h-[calc(100%-24px)] w-[1px] overflow-hidden">
                  <motion.div
                    className="absolute left-0 h-[15%] w-[2px] rounded-full"
                    style={{
                      background:
                        "linear-gradient(180deg, transparent 0%, rgba(147, 51, 234, 0.4) 20%, rgba(147, 51, 234, 0.8) 50%, rgba(255, 255, 255, 0.9) 60%, rgba(147, 51, 234, 0.8) 70%, rgba(147, 51, 234, 0.4) 90%, transparent 100%)",
                      filter: "blur(0.5px)",
                      boxShadow: "0 0 20px rgba(147, 51, 234, 1), 0 0 40px rgba(147, 51, 234, 0.8)",
                      willChange: "top",
                    }}
                    initial={{ top: "-15%" }}
                    animate={{
                      top: "100%",
                    }}
                    transition={{
                      duration: 0.8,
                      repeat: Infinity,
                      repeatDelay: 3,
                      ease: "linear",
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
                    className={`${index < timelineSteps.length - 1 ? "mb-8" : ""} relative rounded`}
                  >
                    <div className="absolute top-[24px] left-[-26px] h-3 w-3 rounded-full bg-gray-400 dark:bg-gray-500"></div>
                    <div className="mb-2 text-sm font-medium">{step.day}</div>
                    <div className="bg-background text-card-foreground text-card-foreground bg-card rounded-xl border transition-all duration-300 hover:shadow-lg">
                      <div className="flex flex-col space-y-1.5 p-6">
                        <h3 className="text-foreground mb-2 text-lg font-medium tracking-tight">
                          {step.title}
                        </h3>
                      </div>
                      <div className="space-y-4 p-6 pt-0">
                        {step.items.map((item) => (
                          <div key={item} className="flex gap-2">
                            <CheckIcon
                              className="text-primary h-5 w-5 flex-shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-foreground text-sm sm:text-base">{item}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            {/* Desktop Cards */}
            <div className="hidden gap-6 md:grid md:grid-cols-3">
              {timelineSteps.map((step, index) => (
                <motion.div
                  key={step.day}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                  viewport={{ once: true }}
                  className="text-card-foreground bg-card rounded-xl border transition-all duration-300 hover:shadow-lg"
                >
                  <div className="flex flex-col space-y-1.5 p-6">
                    <h3 className="text-foreground mb-2 text-lg font-medium tracking-tight">
                      {step.title}
                    </h3>
                  </div>
                  <div className="space-y-4 p-6 pt-0">
                    {step.items.map((item) => (
                      <div key={item} className="flex gap-2">
                        <CheckIcon
                          className="text-primary h-5 w-5 flex-shrink-0"
                          aria-hidden="true"
                        />
                        <span className="text-muted-foreground text-sm sm:text-base">{item}</span>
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

SectionTimeline.displayName = "SectionTimeline"

export default SectionTimeline
