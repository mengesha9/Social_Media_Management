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
    title: "Manage all client accounts in one place",
    description:
      "Run multiple client personas across platforms from a single dashboard. Each persona is trained to match the client's voice, positioning, and engagement style",
  },
  {
    icon: CheckCircleIcon,
    title: "Full control and approval workflows",
    description:
      "Set approval rules, posting schedules, and guardrails. Choose what requires review and what can be scheduled after approval.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Train and validate client personas",
    description:
      "Refine each client's digital persona through direct interaction. Test responses, adjust tone, and confirm voice accuracy before anything goes live.",
  },
  {
    icon: UserSearchIcon,
    title: "Audience aware engagement",
    description:
      "Surface relevant accounts and conversations, then draft replies and interactions for review. Insights are tracked and reported automatically.",
  },
  {
    icon: WindowIcon,
    title: "Autonomous Client Growth",
    description:
      "Track what works, refine your approach, and execute consistently across client accounts. Squib streamlines the workflow from drafts to approvals to publishing.",
  },
  {
    icon: ClipboardIcon,
    title: "Deploy across LinkedIn and X",
    description:
      "Run client personas across platforms with content optimized for each environment. Maintain brand consistency while adapting to platform specific engagement patterns.",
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
            One system for managing, executing, and scaling client social
          </h2>
          <p className="text-muted-foreground max-w-3xl text-sm sm:text-base md:text-lg">
            Squib is built for agencies managing multiple client accounts. Create and train digital
            personas, automate execution, and track growth across your entire portfolio from one
            system.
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
            Built for agencies scaling client delivery without scaling team size.
          </p>
        </div>
      </div>
    </section>
  )
}

export default SectionFeaturesOptimized
