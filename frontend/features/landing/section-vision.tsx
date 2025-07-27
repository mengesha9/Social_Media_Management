"use client"

import { motion } from "motion/react"
import React from "react"
import { ArrowTrendingUpIcon, CalendarDaysIcon, GlobeAltIcon } from "@heroicons/react/24/outline"

const roadmap = [
  {
    timeframe: "90 Days",
    title: "Establish the Category",
    description: "Build foundation, ship multi-platform integrations, formalize partnerships",
    metrics: ["Growing customer base", "LinkedIn, Instagram, Reddit, Discord", "Sub-2 hour onboarding"],
    icon: ArrowTrendingUpIcon,
    color: "from-purple-600/20 to-purple-600/5"
  },
  {
    timeframe: "12 Months",
    title: "Scale Digital Twinning Infrastructure",
    description: "Hundreds of active digital twins, continuous platform integrations, begin advanced features",
    metrics: ["Scaling revenue", "Talking to digital twins", "Advanced lead generation"],
    icon: CalendarDaysIcon,
    color: "from-blue-600/20 to-blue-600/5"
  },
  {
    timeframe: "2026-2030",
    title: "The World We're Building",
    description: "From social media agents to enterprise-scale multi-agent systems for human omnipresence",
    metrics: ["Collective intelligence search", "Market prediction systems", "Enterprise-scale deployment"],
    icon: GlobeAltIcon,
    color: "from-green-600/20 to-green-600/5"
  }
]

const SectionVision: React.FC = () => {
  return (
    <section className="relative w-full py-12 sm:py-16 lg:py-24 bg-muted/30">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="mb-12"
        >
          <span className="text-primary font-medium text-sm sm:text-base">Our Vision</span>
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight md:text-5xl lg:text-6xl mt-2 mb-3 sm:mb-4">
            Building the Infrastructure for Human Omnipresence
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg md:text-xl !leading-7 sm:!leading-8 max-w-3xl">
            By 2026, having digital twins will feel as natural as having an email address. Knowledge workers will design 
            their digital presence once, then let their twins handle the execution.
          </p>
        </motion.div>

        <div className="space-y-6">
          {roadmap.map((phase, index) => (
            <motion.div
              key={phase.timeframe}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ 
                duration: 0.5, 
                delay: index * 0.1,
                ease: "easeOut"
              }}
              viewport={{ once: true }}
              className="group relative"
            >
              <div className={`rounded-lg border border-border bg-gradient-to-r ${phase.color} p-8 transition-all duration-200 hover:shadow-lg hover:border-primary/30`}>
                <div className="flex flex-col sm:flex-row sm:items-start gap-6">
                  <div className="flex-shrink-0">
                    <div className="flex items-center justify-center h-14 w-14 rounded-lg bg-background border border-border group-hover:border-primary/50 transition-colors">
                      {React.createElement(phase.icon, {
                        className: "h-7 w-7 text-primary"
                      })}
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="mb-4">
                      <span className="text-sm font-medium text-primary">{phase.timeframe}</span>
                      <h3 className="text-xl sm:text-2xl font-semibold text-foreground mt-1">{phase.title}</h3>
                    </div>
                    <p className="text-base text-muted-foreground mb-4">{phase.description}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {phase.metrics.map((metric, i) => (
                        <div key={i} className="flex items-center">
                          <div className="h-1 w-1 rounded-full bg-primary mr-2 flex-shrink-0" />
                          <span className="text-sm text-foreground/80">{metric}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
              {index < roadmap.length - 1 && (
                <div className="absolute left-7 top-full h-6 w-px bg-gradient-to-b from-border to-transparent" />
              )}
            </motion.div>
          ))}
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          viewport={{ once: true }}
          className="mt-16 relative overflow-hidden rounded-lg bg-gradient-to-br from-primary/20 via-primary/10 to-transparent p-8 sm:p-12"
        >
          <div className="relative z-10">
            <h3 className="text-2xl sm:text-3xl font-semibold text-foreground text-center mb-4">
              Digital Twins Change Everything
            </h3>
            <p className="mx-auto max-w-2xl text-base sm:text-lg text-muted-foreground text-center !leading-relaxed">
              Today, you exist in one place at one time. Tomorrow, you'll exist everywhere simultaneously. 
              When industry news breaks, your twin contributes with your perspective. When a potential customer 
              asks about your product at 3am in Tokyo, your twin responds with your expertise.
            </p>
          </div>
          <div className="absolute -right-24 -top-24 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute -left-24 -bottom-24 h-48 w-48 rounded-full bg-primary/10 blur-3xl" />
        </motion.div>
      </div>
    </section>
  )
}

export default SectionVision