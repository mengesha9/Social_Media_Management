import Router from "next/router"
import React, { useRef, useState, useEffect } from "react"

// Define the Step interface for type safety
interface Step {
  number: string
  title: string
  description: string
  features: string[]
}

const SectionOnboarding = () => {
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [scrollProgress, setScrollProgress] = useState(0)

  const steps: Step[] = [
    {
      number: "01",
      title: "Demo Call",
      description:
        "Experience real examples of AI that sounds genuinely human. No robotic posts, no generic GPT content.",
      features: [
        "Real client examples & case studies",
        "Voice tuning process walkthrough",
        "Use-case specific Q&A",
        "Recording & follow-up summary",
      ],
    },
    {
      number: "02",
      title: "Brand + Voice Interview",
      description:
        "Deep-dive session to understand your unique voice, tone, and personality. Like onboarding a new team member.",
      features: [
        "Comprehensive personality mapping",
        "Tone & style preferences",
        "Content samples & voice memos",
        "Interactive personality quiz",
      ],
    },
    {
      number: "03",
      title: "Tuning Sessions",
      description:
        "One or two dedicated sessions to review, refine, and polish your agent until it sounds exactly like you. Our AI engineers will be available to help you with any questions or issues you may have.",
      features: [
        "Initial draft review & feedback",
        "Real-time voice adjustments",
        "Multi-platform content testing",
        "Final polish & go-live prep",
      ],
    },
    {
      number: "04",
      title: "Platform Onboarding",
      description:
        "Complete setup on the Squib platform with dedicated activation assistance to ensure you're ready to launch.",
      features: [
        "Platform dashboard walkthrough",
        "Digital twin platformsetup",
        "Ongoing success support",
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
      className={`group relative mt-2 mb-8 max-w-[400px] min-w-[320px] flex-shrink-0 overflow-hidden rounded-3xl border-2 border-gray-100 bg-white/20 px-6 py-6 shadow-lg transition-all duration-300 ease-out hover:-translate-y-[2px] hover:scale-102 hover:shadow-xl sm:min-w-[360px] ${
        itemIndex === 0 ? "ml-8" : ""
      } ${isLast ? "mr-8" : ""}`}
    >
      {/* Step Number Badge */}
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-gray-100 shadow-sm">
        <span className="text-lg font-bold text-black">{step.number}</span>
      </div>

      {/* Title */}
      <h3 className="mb-3 text-xl font-bold text-gray-900">{step.title}</h3>

      {/* Mock Interface Elements */}
      <div className="mb-4 space-y-4">
        {step.number === "01" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Select Demo Time
              </label>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-[#9153C5] bg-[#9153C5]/5 px-3 py-2 text-center">
                  <div className="text-xs font-medium text-[#9153C5]">
                    Today
                  </div>
                  <div className="text-sm text-gray-700">2:00 PM</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-center">
                  <div className="text-xs font-medium text-gray-500">Wed</div>
                  <div className="text-sm text-gray-500">4:00 PM</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-center">
                  <div className="text-xs font-medium text-gray-500">Thurs</div>
                  <div className="text-sm text-gray-500">10:00 AM</div>
                </div>
                <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-center">
                  <div className="text-xs font-medium text-gray-500">Fri</div>
                  <div className="text-sm text-gray-500">3:00 PM</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step.number === "02" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Brand Voice
              </label>
              <div className="justify-left flex flex-wrap gap-2 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
                <span className="inline-flex items-center rounded-full border border-[#9153C5] bg-[#9153C5]/10 px-4 py-1.5 text-sm font-medium text-[#9153C5]">
                  Professional
                </span>
                <span className="inline-flex items-center rounded-full border border-[#9153C5] bg-[#9153C5]/10 px-4 py-1.5 text-sm font-medium text-[#9153C5]">
                  Authentic
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Tone Preference
              </label>
              <div className="justify-left flex flex-wrap gap-2 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3">
                <span className="inline-flex items-center rounded-full border border-[#9153C5] bg-[#9153C5]/10 px-4 py-1.5 text-sm font-medium text-[#9153C5]">
                  Genuine
                </span>
                <span className="inline-flex items-center rounded-full border border-[#9153C5] bg-[#9153C5]/10 px-4 py-1.5 text-sm font-medium text-[#9153C5]">
                  Kind
                </span>
                <span className="inline-flex items-center rounded-full border border-[#9153C5] bg-[#9153C5]/10 px-4 py-1.5 text-sm font-medium text-[#9153C5]">
                  Thoughtful
                </span>
              </div>
            </div>
          </div>
        )}

        {step.number === "03" && (
          <div className="space-y-3">
            <div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">
                  Curation Progress
                </span>
                <span className="text-sm text-gray-500">85%</span>
              </div>
              <div className="h-2 rounded-full bg-gray-200">
                <div className="h-2 w-4/5 rounded-full bg-gradient-to-r from-[#9153C5] to-[#7C3AED]"></div>
              </div>
            </div>
          </div>
        )}

        {step.number === "04" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">
                Activation Checklist
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-3 rounded-lg bg-gray-50 px-3 py-2">
                  <div className="flex h-4 w-4 items-center justify-center rounded-full bg-gray-400">
                    <svg
                      className="h-2.5 w-2.5 text-white"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <span className="text-sm text-gray-700">Agent Creation</span>
                </div>
                <div className="flex items-center gap-3 rounded-lg bg-gray-50 px-3 py-2">
                  <div className="flex h-4 w-4 items-center justify-center rounded-full bg-gray-400">
                    <svg
                      className="h-2.5 w-2.5 text-white"
                      fill="currentColor"
                      viewBox="0 0 20 20"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                  <span className="text-sm text-gray-700">
                    Agent Finetuning + Customization
                  </span>
                </div>

                <div className="flex items-center gap-3 rounded-lg bg-[#9153C5]/5 px-3 py-2">
                  <div className="h-4 w-4 rounded-full border-2 border-gray-300"></div>
                  <span className="text-sm text-[#9153C5]">
                    Platform Onboarding
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Description */}
      <p className="mb-4 text-sm leading-relaxed text-gray-600">
        {step.description}
      </p>

      {/* Features */}
      <div className="space-y-2">
        {step.features.map((feature, featureIndex) => (
          <div key={featureIndex} className="flex items-center gap-3">
            <div className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#9153C5]" />
            <span className="text-sm text-gray-600">{feature}</span>
          </div>
        ))}
      </div>

      {/* Hover Button */}
      <div className="absolute right-8 bottom-8 left-8 translate-y-4 opacity-0 transition-all duration-300 ease-out group-hover:translate-y-0 group-hover:opacity-100">
        <button
          onClick={() => {
            Router.push("/schedule-demo")
          }}
          className="w-full cursor-pointer rounded-xl bg-gradient-to-r from-[#9153C5] to-[#7C3AED] py-3 text-sm font-semibold text-white shadow-lg transition-all duration-200 hover:shadow-xl"
        >
          {step.number === "01" && "Schedule Demo"}
          {step.number === "02" && "Begin Interview"}
          {step.number === "03" && "Start Tuning"}
          {step.number === "04" && "Access Platform"}
        </button>
      </div>
    </div>
  )

  return (
    <section className="bg-white py-16">
      <div className="mx-auto max-w-7xl px-6 lg:px-8">
        {/* Header */}
        <div className="mb-16 text-center">
          <p className="mb-2 pb-2 text-left font-medium text-[#9153C5] sm:pb-0 sm:text-center">
            4-Week White-Glove Process
          </p>
          <h2 className="pb-3 text-3xl font-bold tracking-tight text-black sm:pb-2 sm:text-4xl">
            The first AI social agent that sounds like a human
          </h2>
          <p className="mx-auto mt-3 mb-12 max-w-2xl text-lg text-gray-500">
            Our human-in-the-loop process creates a custom digital persona that
            captures your unique voice, personality, and expertise. No more
            robotic posts.
          </p>
        </div>

        {/* Carousel Container */}
        <div className="relative">
          {/* Navigation Arrows Container */}
          <div className="absolute -top-16 right-0 z-10 hidden gap-2 md:flex">
            {/* Left Arrow */}
            <button
              onClick={scrollLeft}
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white shadow-lg transition-all duration-200 ${
                canScrollLeft
                  ? "cursor-pointer border-[#9153C5] text-[#9153C5] hover:bg-[#9153C5] hover:text-white"
                  : "border-gray-200 text-gray-300"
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
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 bg-white shadow-lg transition-all duration-200 ${
                canScrollRight
                  ? "cursor-pointer border-[#9153C5] text-[#9153C5] hover:bg-[#9153C5] hover:text-white"
                  : "border-gray-200 text-gray-300"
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
              <div className="h-1 w-full rounded-full bg-gray-200"></div>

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
