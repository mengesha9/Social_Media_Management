"use client"

import {
  CheckCircleIcon,
  ClipboardIcon,
  MagnifyingGlassIcon,
  WindowIcon,
} from "@heroicons/react/24/outline"
import { Bot, UserSearchIcon } from "lucide-react"
import React, { useEffect, useRef, useState } from "react"
import FeaturesMobile from "./features-mobile"

const content: {
  icon: React.ElementType
  title: string
  description: string
}[] = [
  {
    icon: Bot,
    title: "Client Portfolio Management",
    description:
      "Manage multiple client personas simultaneously across platforms. Each digital persona maintains authentic voice patterns and engagement strategies tailored to your client's brand.",
  },
  {
    icon: CheckCircleIcon,
    title: "Agency-Grade Controls",
    description:
      "Full client approval workflows or autonomous operation. Set posting schedules, engagement parameters, and brand guidelines with precise controls.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Persona Training & Testing",
    description:
      "Train each client's digital persona through direct chat interactions. Test responses, refine personality traits, and ensure authentic voice replication before deployment.",
  },
  {
    icon: UserSearchIcon,
    title: "Intelligent Client Targeting",
    description:
      "AI analyzes each client's target audience and engages with prospects in their industry. Generate weekly reports delivered to your client's inbox.",
  },
  {
    icon: WindowIcon,
    title: "Autonomous Client Brand Growth",
    description:
      "Client personas operate continuously across time zones. Deliver consistent growth results while your agency team focuses on strategy and new client acquisition.",
  },
  {
    icon: ClipboardIcon,
    title: "Multi-Platform Deployment",
    description:
      "Deploy client personas across LinkedIn and Twitter with platform-optimized content. Maintain brand consistency while adapting to each platform's engagement patterns.",
  },
]

const SectionFeaturesOptimized = () => {
  const [visibleItems, setVisibleItems] = useState<Set<number>>(new Set())
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = parseInt(entry.target.getAttribute("data-index") || "0")
          if (entry.isIntersecting) {
            setVisibleItems((prev) => new Set(prev).add(index))
          }
        })
      },
      { threshold: 0.1, rootMargin: "50px" },
    )

    itemRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref)
    })

    return () => observer.disconnect()
  }, [])

  return (
    <section
      id="features"
      className="container mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 lg:py-16"
    >
      <div className="flex flex-col space-y-6 sm:space-y-12">
        <div className="flex flex-col items-center space-y-3 text-center sm:space-y-4">
          <h2 className="text-foreground text-2xl font-medium tracking-tight sm:text-3xl md:text-4xl lg:text-5xl">
            The Go To Platform for Agency Client Management
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm sm:text-base md:text-lg">
            The complete platform for creating authentic client personas that grow brands 24/7. From
            persona training to advanced analytics, agencies can manage multiple clients, track
            their growth, and optimize their strategy with ease.
          </p>
        </div>

        {/* Mobile view */}
        <div className="block sm:hidden">
          <FeaturesMobile />
        </div>

        {/* Desktop grid */}
        <div className="hidden grid-cols-1 gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {content.map((item, index) => {
            const Icon = item.icon
            return (
              <div
                key={index}
                ref={(el) => {
                  itemRefs.current[index] = el
                }}
                data-index={index}
                className={`group bg-card rounded-xl border p-6 transition-all duration-300 hover:shadow-lg ${
                  visibleItems.has(index) ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
                }`}
                style={{
                  transitionDelay: visibleItems.has(index) ? `${index * 50}ms` : "0ms",
                }}
              >
                <div className="flex flex-col space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="bg-primary/10 text-primary rounded-lg p-2">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-foreground text-lg font-medium">{item.title}</h3>
                  </div>
                  <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* CTA section */}
        <div className="flex flex-col items-center space-y-4 pt-6 sm:pt-8">
          <p className="text-muted-foreground text-center text-sm sm:text-base">
            Join leading agencies who are delivering exceptional client results with digital
            personas.
          </p>
        </div>
      </div>
    </section>
  )
}

export default SectionFeaturesOptimized
