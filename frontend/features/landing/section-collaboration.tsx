"use client"

import { cn } from "@/utils/ui/utils"
import { motion } from "motion/react"
import Image from "next/image"
import { memo, useState } from "react"

const features = [
  {
    id: "schedule",
    title: "Multi-Client Scheduling",
    description:
      "Master your content strategy with unified scheduling across all client accounts. Plan weeks ahead, coordinate cross-client campaigns, and ensure no opportunity is missed.",
    image: "/schedule.png",
    lightImage: "/schedule.png",
  },
  {
    id: "content",
    title: "Client-Specific Content",
    description:
      "Generate posts tailored to each client's voice and industry. Attach images and videos to your posts for maximum engagement.",
    image: "/create-post.png",
    lightImage: "/create-post.png",
  },
  {
    id: "learning",
    title: "Agency Oversight",
    description:
      "Review and approve content to refine each persona and maintain brand consistency across your client portfolio. Agencies can also review and approve content for each client.",
    image: "/continuous-learning.png",
    lightImage: "/continuous-learning.png",
  },
]

const SectionCollaboration = memo(function SectionCollaboration() {
  const [activeFeature, setActiveFeature] = useState("schedule")

  return (
    <section className="pt-6 pb-12 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Left content */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            whileInView={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            viewport={{ once: true }}
            className="max-w-lg"
          >
            <div className="mb-6">
              <h2 className="text-foreground text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
                Built for agencies
              </h2>
            </div>
            <p className="text-muted-foreground mb-6 text-sm sm:mb-8 sm:text-base md:text-lg">
              Manage multiple client personas effortlessly with powerful tools designed for
              agencies. Deploy personas, schedule content, and track growth across entire client
              portfolios.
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
                    ease: "easeOut",
                  }}
                  viewport={{ once: true }}
                  onClick={() => setActiveFeature(feature.id)}
                  className={cn(
                    "flex h-[100px] w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-200 sm:h-[120px] sm:gap-4 sm:px-4 sm:py-3",
                    activeFeature === feature.id ? "bg-muted" : "hover:bg-muted/50",
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 w-1 rounded-full transition-all duration-200 sm:mt-1",
                      activeFeature === feature.id
                        ? "bg-primary h-[72px] sm:h-[88px]"
                        : "bg-muted-foreground/30 h-10 sm:h-12",
                    )}
                  />
                  <div className="flex-1 py-0.5 sm:py-1">
                    <h3
                      className={cn(
                        "text-sm font-medium transition-colors duration-200 sm:text-base",
                        activeFeature === feature.id ? "text-foreground" : "text-muted-foreground",
                      )}
                    >
                      {feature.title}
                    </h3>
                    <div className="relative mt-1.5 pr-2 sm:mt-2 sm:pr-4">
                      <p
                        className={cn(
                          "text-muted-foreground text-xs transition-opacity duration-300 sm:text-sm",
                          activeFeature !== feature.id && "opacity-0",
                        )}
                      >
                        {feature.description}
                      </p>
                      {activeFeature !== feature.id && (
                        <p className="absolute inset-0 text-xs text-transparent sm:text-sm">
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
            className="relative h-[300px] overflow-hidden rounded-xl sm:h-[400px] lg:h-[500px]"
            style={{ backfaceVisibility: "hidden", willChange: "opacity" }}
          >
            {features.map((feature) => (
              <motion.div
                key={feature.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: feature.id === activeFeature ? 1 : 0 }}
                transition={{
                  duration: 0.3,
                  ease: "easeInOut",
                }}
                className="absolute inset-0"
                style={{ willChange: "opacity" }}
              >
                <Image
                  src={feature.image}
                  alt={feature.title}
                  fill
                  className="object-contain p-4"
                  loading="lazy"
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

SectionCollaboration.displayName = "SectionCollaboration"

export default SectionCollaboration
