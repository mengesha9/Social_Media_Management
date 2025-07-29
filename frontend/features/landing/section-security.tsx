"use client"

import React, { memo } from "react"
import { motion } from "motion/react"
import Image from "next/image"

const securityFeatures = [
  {
    title: "Voice/Tone Authenticity",
    description: "We build 1:1 digital twins that sound like you and grow your brand authentically.",
    image: "/voice.png",
    externalImage: "/voice.png"
  },
  {
    title: "Autonomous Engagement",
    description: "Your agent can post, reply, and engage with your audience authentically to drive account growth.",
    image: "/auto.png",
    externalImage: "/auto.png"
  },
  {
    title: "Custom Built Agents",
    description: "Agents built exactly how you want them - create your own unique digital presence.",
    image: "/custom.png",
    externalImage: "/custom.png"
  },
  {
    title: "Any Funnel and CTA",
    description: "Your agent intelligently identifies and optimizes for your specific funnel and CTA goals.",
    image: "/funnel.png",
    externalImage: "/funnel.png"
  }
]

const SectionSecurity = memo(function SectionSecurity() {
  return (
    <section className="pt-12 pb-12 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          viewport={{ once: true }}
          className="flex flex-col items-center space-y-4 mb-12 text-center"
        >
          <h3 className="text-3xl sm:text-4xl font-medium tracking-tight md:text-5xl lg:text-6xl">
            Agency ready
          </h3>
          <p className="text-center text-muted-foreground text-base sm:text-lg sm:max-w-2xl sm:mx-auto md:text-xl lg:mx-0 !leading-7 sm:!leading-8">
            Built for agencies managing multiple clients. Scale confidently with enterprise features designed for growth and performance.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 sm:gap-6 lg:gap-12">
          {securityFeatures.map((feature, index) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
              viewport={{ once: true }}
              className="text-card-foreground border-0 shadow-none p-0"
            >
              <div className="flex flex-col space-y-1.5 p-0 mb-3 sm:mb-4">
                <Image
                  src={feature.externalImage}
                  alt={feature.title}
                  width={400}
                  height={400}
                  className="object-cover rounded-lg overflow-hidden aspect-square"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  placeholder="blur"
                  blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                  loading="lazy"
                />
              </div>
              <div className="flex flex-col space-y-3 sm:space-y-4 p-0">
                <h3 className="text-lg sm:text-xl font-semibold">{feature.title}</h3>
                <p className="text-muted-foreground text-sm sm:text-base">{feature.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
})

SectionSecurity.displayName = 'SectionSecurity'

export default SectionSecurity