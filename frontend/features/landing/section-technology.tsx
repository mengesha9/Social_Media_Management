"use client"

import { motion } from "motion/react"
import React from "react"
import { ChartBarIcon, CpuChipIcon, LightBulbIcon, ShieldCheckIcon } from "@heroicons/react/24/outline"

const SectionTechnology: React.FC = () => {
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
          <span className="text-primary font-medium text-sm sm:text-base">Our Technology</span>
          <h2 className="text-3xl sm:text-4xl font-medium tracking-tight md:text-5xl lg:text-6xl mt-2 mb-3 sm:mb-4">
            The Technical Edge That Changes Everything
          </h2>
          <p className="text-muted-foreground text-base sm:text-lg md:text-xl !leading-7 sm:!leading-8 max-w-3xl">
            We've achieved 74% accuracy in mimicking human behavior through a novel reinforcement learning 
            architecture that improves with every interaction. Our breakthrough makes digital twins accessible and scalable.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          viewport={{ once: true }}
          className="rounded-lg border border-border bg-gradient-to-b from-muted/50 to-muted/30 p-8 mb-12"
        >
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2">
            <div>
              <h3 className="text-xl font-medium text-foreground mb-4">Traditional Approach</h3>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">×</span>
                  <span>Limited accuracy with generic models</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">×</span>
                  <span>Expensive infrastructure requirements</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">×</span>
                  <span>Static models that don't improve</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">×</span>
                  <span>Complex setup and maintenance</span>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="text-xl font-medium text-primary mb-4">Our RL Innovation</h3>
              <ul className="space-y-3 text-sm text-foreground">
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  <span>74% accuracy and improving daily</span>
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  <span>Efficient, cost-effective architecture</span>
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  <span>Real-time learning from interactions</span>
                </li>
                <li className="flex items-start">
                  <span className="text-green-500 mr-2">✓</span>
                  <span>Network effects make all agents smarter</span>
                </li>
              </ul>
            </div>
          </div>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: CpuChipIcon,
              title: "Adaptive RL Architecture",
              description: "Agents improve in real-time. Each rejection teaches why. Each success reinforces patterns."
            },
            {
              icon: LightBulbIcon,
              title: "Platform-Native Intelligence",
              description: "We don't post to platforms - we live on them. Understanding context, vibes, and dynamics."
            },
            {
              icon: ChartBarIcon,
              title: "Compound Learning Effects",
              description: "Customer #100 benefits from patterns learned from customers #1-99. Network effects for AI."
            },
            {
              icon: ShieldCheckIcon,
              title: "Platform Compliance",
              description: "LinkedIn private API access. Strict adherence to guidelines. Built for partnerships."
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
              className="group relative bg-background hover:bg-muted/20 rounded-lg border border-border overflow-hidden transition-all duration-200 hover:shadow-md hover:border-primary/30"
            >
              <article className="p-6">
                <div className="flex items-center justify-center h-12 w-12 rounded-lg bg-primary/10 mb-4 group-hover:bg-primary/20 transition-colors">
                  {React.createElement(item.icon, {
                    className: "h-6 w-6 text-primary"
                  })}
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground text-sm !leading-relaxed">
                  {item.description}
                </p>
              </article>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default SectionTechnology