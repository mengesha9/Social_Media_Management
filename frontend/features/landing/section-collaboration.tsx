"use client"

import React, { useState, memo } from "react"
import { motion, AnimatePresence } from "motion/react"
import { cn } from "@/utils/ui/utils"
import Image from "next/image"

const features = [
  {
    id: "schedule",
    title: "Schedule & Calendar",
    description: "Visual calendar to schedule posts weeks in advance. See your entire content pipeline at a glance and ensure consistent engagement.",
    image: "/schedule.png",
    lightImage: "/schedule.png"
  },
  {
    id: "content",
    title: "Smart Content Creation",
    description: "Tell your agent what type of content you need. It generates posts with relevant images, perfectly matching your voice and brand.",
    image: "/create-post.png",
    lightImage: "/create-post.png"
  },
  {
    id: "learning",
    title: "Continuous Learning",
    description: "Your twin evolves with every interaction. Accept or reject posts to refine its understanding and create your perfect digital voice.",
    image: "/continuous-learning.png",
    lightImage: "/continuous-learning.png"
  }
]

const SectionCollaboration = memo(function SectionCollaboration() {
  const [activeFeature, setActiveFeature] = useState("schedule")

  return (
    <section className="pt-6 pb-12 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 sm:gap-12 lg:gap-16 items-center">
          {/* Left content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="max-w-lg"
          >
            <div className="mb-6">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-medium tracking-tight">
                Built for agencies
              </h2>
            </div>
            <p className="text-muted-foreground text-base sm:text-lg mb-6 sm:mb-8">
              Manage multiple clients effortlessly with powerful tools designed for scale. Deploy twins, schedule content, and track growth across all accounts.
            </p>

            {/* Feature tabs */}
            <div className="space-y-2">
              {features.map((feature, index) => (
                <motion.button
                  key={feature.id}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  transition={{ 
                    duration: 0.3, 
                    delay: index * 0.05,
                    ease: "easeOut"
                  }}
                  viewport={{ once: true }}
                  onClick={() => setActiveFeature(feature.id)}
                  className={cn(
                    "w-full flex items-start gap-3 sm:gap-4 px-3 sm:px-4 py-2.5 sm:py-3 rounded-lg text-left transition-colors duration-200 h-[100px] sm:h-[120px]",
                    activeFeature === feature.id
                      ? "bg-muted"
                      : "hover:bg-muted/50"
                  )}
                >
                  <div className={cn(
                    "w-1 rounded-full transition-all duration-200 mt-0.5 sm:mt-1",
                    activeFeature === feature.id
                      ? "bg-primary h-[72px] sm:h-[88px]"
                      : "bg-muted-foreground/30 h-10 sm:h-12"
                  )} />
                  <div className="flex-1 py-0.5 sm:py-1">
                    <h3 className={cn(
                      "text-sm sm:text-base font-medium transition-colors duration-200",
                      activeFeature === feature.id
                        ? "text-foreground"
                        : "text-muted-foreground"
                    )}>
                      {feature.title}
                    </h3>
                    <div className="relative mt-1.5 sm:mt-2 pr-2 sm:pr-4">
                      <p className={cn(
                        "text-xs sm:text-sm text-muted-foreground transition-opacity duration-300",
                        activeFeature !== feature.id && "opacity-0"
                      )}>
                        {feature.description}
                      </p>
                      {activeFeature !== feature.id && (
                        <p className="text-xs sm:text-sm text-transparent absolute inset-0">
                          {feature.description}
                        </p>
                      )}
                    </div>
                  </div>
                </motion.button>
              ))}
            </div>
          </motion.div>

          {/* Right content - Image carousel */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="relative h-[300px] sm:h-[400px] lg:h-[500px] rounded-xl overflow-hidden"
            style={{ backfaceVisibility: 'hidden', willChange: 'opacity' }}
          >
            {features.map((feature) => (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: feature.id === activeFeature ? 1 : 0 }}
                transition={{ 
                  duration: 0.3,
                  ease: "easeInOut"
                }}
                className="absolute inset-0"
                style={{ willChange: 'opacity' }}
              >
                <Image
                  src={feature.image}
                  alt={feature.title}
                  fill
                  className="object-contain p-4"
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  placeholder="blur"
                  blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                />
              </motion.div>
            ))}

          </motion.div>
        </div>
      </div>
    </section>
  )
})

SectionCollaboration.displayName = 'SectionCollaboration'

export default SectionCollaboration