import { useRouter } from "next/navigation"
import React, { useRef, useState, useEffect } from "react"

// Define the Step interface for type safety
interface Step {
  number: string
  title: string
  description: string
  features: string[]
}

const SectionOnboarding = () => {
  const router = useRouter()
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [scrollProgress, setScrollProgress] = useState(0)

  const steps: Step[] = [
    {
      number: "01",
      title: "Build Your Agent",
      description:
        "Choose between LinkedIn or X and start building your digital twin. Our AI analyzes your style and creates a unique voice model.",
      features: [
        "Select LinkedIn or Twitter/X platform",
        "AI-powered voice analysis",
        "Upload content samples",
        "Instant digital twin creation",
      ],
    },
    {
      number: "02",
      title: "Refine & Perfect",
      description:
        "Chat with your digital twin to test responses. Fine-tune personality traits, adjust tone, and ensure it sounds exactly like you.",
      features: [
        "Live chat with your AI twin",
        "Personality slider controls",
        "A/B test different voices",
        "Real-time adjustments",
      ],
    },
    {
      number: "03",
      title: "Connect Platforms",
      description:
        "Securely connect your social media accounts. Your credentials are encrypted and you maintain full control.",
      features: [
        "One-click platform connection",
        "Enterprise-grade security",
        "Multi-account support",
        "OAuth authentication",
      ],
    },
    {
      number: "04",
      title: "Deploy & Scale",
      description:
        "Launch your agent and watch it grow your brand 24/7. Deploy across multiple accounts and track performance in real-time.",
      features: [
        "24/7 autonomous operation",
        "Deploy to multiple accounts",
        "Real-time analytics dashboard",
        "Smart scheduling & engagement",
      ],
    },
  ]

  // Check scroll position and update arrow states
  const checkScrollPosition = () => {
    if (scrollContainerRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } =
        scrollContainerRef.current
      setCanScrollLeft(scrollLeft > 0)
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 1)

      // Calculate scroll progress (0 to 1)
      const maxScroll = scrollWidth - clientWidth
      const progress = maxScroll > 0 ? scrollLeft / maxScroll : 0
      setScrollProgress(progress)
    }
  }

  // Scroll to the left
  const scrollLeft = () => {
    if (scrollContainerRef.current) {
      const cardWidth = scrollContainerRef.current.children[0]?.clientWidth || 0
      const gap = 32 // 2rem gap
      scrollContainerRef.current.scrollBy({
        left: -(cardWidth + gap),
        behavior: "smooth",
      })
    }
  }

  // Scroll to the right
  const scrollRight = () => {
    if (scrollContainerRef.current) {
      const cardWidth = scrollContainerRef.current.children[0]?.clientWidth || 0
      const gap = 32 // 2rem gap
      scrollContainerRef.current.scrollBy({
        left: cardWidth + gap,
        behavior: "smooth",
      })
    }
  }

  // Set up scroll event listener
  useEffect(() => {
    const container = scrollContainerRef.current
    if (container) {
      container.addEventListener("scroll", checkScrollPosition)
      // Initial check
      checkScrollPosition()

      return () => {
        container.removeEventListener("scroll", checkScrollPosition)
      }
    }
  }, [])

  // Handle window resize to update scroll position
  useEffect(() => {
    const handleResize = () => {
      checkScrollPosition()
    }
    window.addEventListener("resize", handleResize)
    return () => window.removeEventListener("resize", handleResize)
  }, [])

  // Reusable component for rendering each step box
  const StepBox = ({
    step,
    itemIndex,
    isLast,
  }: {
    step: Step
    itemIndex: number
    isLast: boolean
  }) => (
    <div
      className={`group border-border bg-card relative mt-2 mb-8 max-w-[400px] min-w-[320px] flex-shrink-0 overflow-hidden rounded-3xl border px-6 py-6 shadow-md transition-all duration-300 ease-out hover:-translate-y-[4px] hover:scale-105 hover:shadow-2xl hover:border-primary/30 sm:min-w-[360px] ${
        itemIndex === 0 ? "ml-8" : ""
      } ${isLast ? "mr-8" : ""}`}
    >
      {/* Step Number Badge */}
      <div className="bg-muted mb-4 flex h-12 w-12 items-center justify-center rounded-xl shadow-sm">
        <span className="text-card-foreground text-lg font-bold">
          {step.number}
        </span>
      </div>

      {/* Title */}
      <h3 className="text-card-foreground mb-3 text-xl font-bold">
        {step.title}
      </h3>

      {/* Mock Interface Elements */}
      <div className="mb-4 space-y-4">
        {step.number === "01" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-foreground-secondary text-sm font-medium">
                Choose Your Platform
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div className="border-primary bg-primary/5 rounded-lg border px-3 py-3 text-center cursor-pointer transition-all hover:bg-primary/10">
                  <svg className="w-8 h-8 mx-auto mb-1 text-primary" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M22.46 6c-.85.38-1.75.65-2.7.77a4.74 4.74 0 002.07-2.63 9.42 9.42 0 01-3 1.15 4.72 4.72 0 00-8.04 4.3A13.4 13.4 0 011.05 4.58a4.7 4.7 0 001.46 6.3 4.68 4.68 0 01-2.14-.59v.06a4.72 4.72 0 003.79 4.63 4.73 4.73 0 01-2.13.08 4.73 4.73 0 004.41 3.28A9.46 9.46 0 010 20.29a13.35 13.35 0 007.24 2.12c8.69 0 13.44-7.2 13.44-13.44l-.02-.61A9.6 9.6 0 0024 4.59a9.32 9.32 0 01-2.74.75 4.74 4.74 0 002.08-2.62z"/>
                  </svg>
                  <div className="text-primary text-sm font-medium">Twitter/X</div>
                </div>
                <div className="border-border bg-accent-background rounded-lg border px-3 py-3 text-center cursor-pointer transition-all hover:bg-muted">
                  <svg className="w-8 h-8 mx-auto mb-1 text-muted-foreground" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M20.5 2h-17A1.5 1.5 0 002 3.5v17A1.5 1.5 0 003.5 22h17a1.5 1.5 0 001.5-1.5v-17A1.5 1.5 0 0020.5 2zM8 19H5v-9h3zM6.5 8.25A1.75 1.75 0 118.3 6.5a1.78 1.78 0 01-1.8 1.75zM19 19h-3v-4.74c0-1.42-.6-1.93-1.38-1.93A1.74 1.74 0 0013 14.19a.66.66 0 000 .14V19h-3v-9h2.9v1.3a3.11 3.11 0 012.7-1.4c1.55 0 3.36.86 3.36 3.66z"/>
                  </svg>
                  <div className="text-muted-foreground text-sm font-medium">LinkedIn</div>
                </div>
              </div>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>No credit card required to start</span>
              </div>
            </div>
          </div>
        )}

        {step.number === "02" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-foreground-secondary text-sm font-medium">
                Chat with Your Twin
              </label>
              <div className="border-border bg-accent-background rounded-lg border p-3">
                <div className="space-y-2">
                  <div className="flex items-start gap-2">
                    <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-medium text-primary">You</span>
                    </div>
                    <div className="bg-muted rounded-lg px-3 py-2 text-sm">
                      What makes you unique?
                    </div>
                  </div>
                  <div className="flex items-start gap-2 justify-end">
                    <div className="bg-primary/10 rounded-lg px-3 py-2 text-sm max-w-[80%]">
                      I help founders scale...
                    </div>
                    <div className="w-8 h-8 rounded-full bg-[#9153C5] flex items-center justify-center flex-shrink-0">
                      <span className="text-xs font-medium text-white">AI</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-foreground-secondary text-xs font-medium">
                Personality Traits
              </label>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Professional</span>
                  <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                    <div className="w-3/4 h-full bg-gradient-to-r from-[#9153C5] to-[#7C3AED]"></div>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Friendly</span>
                  <div className="w-24 h-2 bg-muted rounded-full overflow-hidden">
                    <div className="w-2/3 h-full bg-gradient-to-r from-[#9153C5] to-[#7C3AED]"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step.number === "03" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-foreground-secondary text-sm font-medium">
                Connect Your Accounts
              </label>
              <div className="space-y-2">
                <div className="border-border bg-accent-background rounded-lg border p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-[#1DA1F2]/10 flex items-center justify-center">
                        <svg className="w-5 h-5 text-[#1DA1F2]" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M22.46 6c-.85.38-1.75.65-2.7.77a4.74 4.74 0 002.07-2.63 9.42 9.42 0 01-3 1.15 4.72 4.72 0 00-8.04 4.3A13.4 13.4 0 011.05 4.58a4.7 4.7 0 001.46 6.3 4.68 4.68 0 01-2.14-.59v.06a4.72 4.72 0 003.79 4.63 4.73 4.73 0 01-2.13.08 4.73 4.73 0 004.41 3.28A9.46 9.46 0 010 20.29a13.35 13.35 0 007.24 2.12c8.69 0 13.44-7.2 13.44-13.44l-.02-.61A9.6 9.6 0 0024 4.59a9.32 9.32 0 01-2.74.75 4.74 4.74 0 002.08-2.62z"/>
                        </svg>
                      </div>
                      <div>
                        <div className="text-sm font-medium">@youraccount</div>
                        <div className="text-xs text-muted-foreground">Ready to connect</div>
                      </div>
                    </div>
                    <button className="px-3 py-1 bg-primary text-white text-xs rounded-md font-medium hover:bg-primary/90 transition-colors">
                      Connect
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-muted/50 rounded-lg p-3">
              <div className="flex items-start gap-2 text-xs text-muted-foreground">
                <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
                <span>Bank-level encryption keeps your data secure</span>
              </div>
            </div>
          </div>
        )}

        {step.number === "04" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-foreground-secondary text-sm font-medium">
                Agent Status
              </label>
              <div className="border-border bg-accent-background rounded-lg border p-3">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <span className="text-sm font-medium text-foreground">Active</span>
                  </div>
                  <span className="text-xs text-muted-foreground">24/7 Operation</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div>
                    <div className="text-lg font-semibold text-primary">247</div>
                    <div className="text-xs text-muted-foreground">Posts</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold text-primary">1.2k</div>
                    <div className="text-xs text-muted-foreground">Engagements</div>
                  </div>
                  <div>
                    <div className="text-lg font-semibold text-primary">89%</div>
                    <div className="text-xs text-muted-foreground">Growth</div>
                  </div>
                </div>
              </div>
            </div>
            <div className="bg-gradient-to-r from-[#9153C5]/10 to-[#7C3AED]/10 rounded-lg p-3">
              <div className="flex items-center gap-2 text-xs">
                <svg className="w-4 h-4 text-[#9153C5]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                <span className="text-[#9153C5] font-medium">Deploy across multiple accounts</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Description */}
      <p className="text-muted-foreground mb-4 text-sm leading-relaxed">
        {step.description}
      </p>

      {/* Features */}
      <div className="space-y-2">
        {step.features.map((feature, featureIndex) => (
          <div key={featureIndex} className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#9153C5]" />
            <span className="text-muted-foreground text-sm">{feature}</span>
          </div>
        ))}
      </div>

      {/* Hover Button */}
      <div className="absolute right-8 bottom-8 left-8 translate-y-4 opacity-0 transition-all duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100">
        <button
          onClick={() => {
            router.push("/accounts/sign-up")
          }}
          className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#9153C5] to-[#7C3AED] py-3 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:shadow-xl"
        >
          {step.number === "01" && "Start Building"}
          {step.number === "02" && "Chat with Twin"}
          {step.number === "03" && "Connect Account"}
          {step.number === "04" && "Deploy Agent"}
        </button>
      </div>
    </div>
  )

  return (
    <section className="bg-background py-16">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8 px-0 text-left sm:px-6 sm:text-center">
          <p className="text-primary mb-2 pb-2 text-left font-medium sm:pb-0 sm:text-center">
            Simple 4-Step Process
          </p>
          <h2 className="text-foreground pb-3 text-3xl font-bold tracking-tight sm:pb-2 sm:text-4xl">
            From Zero to Digital Twin <br />
            in Minutes
          </h2>
          <p className="text-muted-foreground mx-auto mt-3 mb-20 max-w-2xl text-lg">
            Create, train, and deploy your AI digital twin that sounds exactly like you.
            No technical skills required - just follow our guided process to automate
            your social presence.
          </p>
        </div>

        {/* Carousel Container */}
        <div className="relative">
          {/* Navigation Arrows Container */}
          <div className="absolute -top-16 right-0 z-10 hidden gap-2 md:flex">
            {/* Left Arrow */}
            <button
              onClick={scrollLeft}
              className={`bg-background flex h-8 w-8 items-center justify-center rounded-full border-2 shadow-lg transition-all duration-200 ${
                canScrollLeft
                  ? "border-muted-less text-muted-less hover:bg-muted-less hover:text-background cursor-pointer"
                  : "border-border text-muted-foreground"
              }`}
              aria-label="Scroll left"
            >
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>

            {/* Right Arrow */}
            <button
              onClick={scrollRight}
              className={`bg-background flex h-8 w-8 items-center justify-center rounded-full border-2 shadow-lg transition-all duration-200 ${
                canScrollRight
                  ? "border-muted-less text-muted-less hover:bg-muted-less hover:text-background cursor-pointer"
                  : "border-border text-muted-foreground"
              }`}
              aria-label="Scroll right"
            >
              <svg
                className="h-6 w-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>

          {/* Scrollable Cards Container */}
          <div
            ref={scrollContainerRef}
            className="scrollbar-hide flex gap-8 overflow-x-auto scroll-smooth pb-4"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {steps.map((step, index) => (
              <StepBox
                key={index}
                step={step}
                itemIndex={index}
                isLast={index === steps.length - 1}
              />
            ))}
          </div>

          {/* Mobile Scroll Indicator - Only visible on small screens */}
          <div className="mt-6 flex justify-center md:hidden">
            <div className="relative w-[70%]">
              {/* Static background line */}
              <div className="bg-muted h-1 w-full rounded-full"></div>

              {/* Moving position indicator */}
              <div
                className="absolute top-0 h-1 w-[10%] rounded-full bg-gradient-to-r from-[#9153C5] to-[#7C3AED] transition-all duration-200 ease-out"
                style={{
                  left: `${scrollProgress * 90}%`, // 90% because the indicator is 10% wide, so max position is 90%
                }}
              ></div>
            </div>
          </div>
        </div>
      </div>

      {/* Hide scrollbar styles */}
      <style jsx>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
      `}</style>
    </section>
  )
}

export default SectionOnboarding
