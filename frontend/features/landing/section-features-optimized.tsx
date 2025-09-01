"use client"

import {
  MagnifyingGlassIcon,
  WindowIcon,
  ClipboardIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline"
import { UserSearchIcon, Bot } from "lucide-react"
import React, { useEffect, useRef, useState } from "react"
import FeaturesMobile from "./features-mobile"

const content: {
  icon: React.ElementType
  title: string
  description: string
}[] = [
  {
    icon: Bot,
    title: "Multiple Digital Twins",
    description:
      "Run multiple agents simultaneously across platforms to amplify your reach. Test different strategies, voices, and engagement patterns to discover what drives the most growth.",
  },
  {
    icon: CheckCircleIcon,
    title: "Complete Control",
    description:
      "Choose between full automation or approve every post. Set posting frequency, engagement levels, and personality traits with precision sliders.",
  },
  {
    icon: MagnifyingGlassIcon,
    title: "Talk to Your Twin",
    description:
      "Chat directly with your AI twin to test responses, refine personality, and ensure it truly sounds like you. Fine-tune every interaction until it's perfect.",
  },
  {
    icon: UserSearchIcon,
    title: "Smart Targeting",
    description:
      "AI analyzes your audience and engages with the right people at the right time. Build genuine connections that convert to customers.",
  },
  {
    icon: WindowIcon,
    title: "24/7 Brand Growth",
    description:
      "Your twins work around the clock across time zones. Wake up to new followers, leads, and opportunities generated while you sleep.",
  },
  {
    icon: ClipboardIcon,
    title: "Cross-Platform Deploy",
    description:
      "Deploy identical twins across LinkedIn and X simultaneously. Maintain consistent brand voice while adapting to each platform's unique culture.",
  },
]

const SectionFeaturesOptimized = () => {
  const [visibleItems, setVisibleItems] = useState<Set<number>>(new Set())
  const itemRefs = useRef<(HTMLDivElement | null)[]>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const index = parseInt(entry.target.getAttribute('data-index') || '0')
          if (entry.isIntersecting) {
            setVisibleItems(prev => new Set(prev).add(index))
          }
        })
      },
      { threshold: 0.1, rootMargin: '50px' }
    )

    itemRefs.current.forEach((ref) => {
      if (ref) observer.observe(ref)
    })

    return () => observer.disconnect()
  }, [])

  return (
    <section className="container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16">
      <div className="flex flex-col space-y-6 sm:space-y-12">
        <div className="flex flex-col space-y-3 sm:space-y-4 items-center text-center">
          <h2 className="text-2xl sm:text-3xl lg:text-5xl font-semibold tracking-tight">
            Everything you need to scale your personal brand
          </h2>
          <p className="text-muted-foreground text-sm sm:text-base lg:text-lg max-w-3xl">
            One platform with all the tools to create authentic AI twins that grow your influence 24/7. 
            From content creation to engagement, we've automated everything while keeping you in control.
          </p>
        </div>

        {/* Mobile view */}
        <div className="block sm:hidden">
          <FeaturesMobile />
        </div>

        {/* Desktop grid */}
        <div className="hidden sm:grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
          {content.map((item, index) => {
            const Icon = item.icon
            return (
              <div
                key={index}
                ref={(el) => { itemRefs.current[index] = el }}
                data-index={index}
                className={`group p-6 rounded-xl border bg-card hover:shadow-lg transition-all duration-300 ${
                  visibleItems.has(index) 
                    ? 'opacity-100 translate-y-0' 
                    : 'opacity-0 translate-y-4'
                }`}
                style={{
                  transitionDelay: visibleItems.has(index) ? `${index * 50}ms` : '0ms'
                }}
              >
                <div className="flex flex-col space-y-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-lg font-semibold">{item.title}</h3>
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            )
          })}
        </div>

        {/* CTA section */}
        <div className="flex flex-col items-center space-y-4 pt-6 sm:pt-8">
          <p className="text-center text-muted-foreground">
            Join thousands of founders and creators who are scaling their influence
          </p>
        </div>
      </div>
    </section>
  )
}

export default SectionFeaturesOptimized