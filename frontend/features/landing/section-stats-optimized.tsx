"use client"

import { memo, useEffect, useRef, useState } from "react"

const stats = [
  {
    topLine: "100,000+",
    bottomLine: "Posts Analyzed",
    label: "Used to train and refine the client's AI persona and engagement strategy",
  },
  {
    topLine: "$2.5M+",
    bottomLine: "in Pipeline",
    label: "Revenue pipeline influenced by social activity executed through Squib",
  },
  {
    topLine: "6 to 1,200",
    bottomLine: "Followers",
    label: "Organic growth achieved in three weeks on a single account",
  },
]

const SectionStatsOptimized = memo(function SectionStatsOptimized() {
  const [isVisible, setIsVisible] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            observer.disconnect()
          }
        })
      },
      { threshold: 0.1 },
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={sectionRef}
      className="flex justify-center pt-8 pb-6 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8"
    >
      <div className="w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div
          className={`mb-8 text-center transition-all duration-500 sm:mb-12 ${
            isVisible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
          }`}
        >
          <h2 className="text-foreground text-2xl font-bold sm:text-3xl md:text-4xl">
            Results from a single client account
          </h2>
          <p className="text-muted-foreground mx-auto mt-3 max-w-2xl text-sm sm:mt-4 sm:text-base">
            Performance achieved using Squib to manage content and engagement for one client.
          </p>
        </div>
        <div className="mx-auto grid grid-cols-1 items-center justify-center gap-8 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3 lg:gap-12">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`text-center transition-all duration-500 ${
                isVisible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
              }`}
              style={{
                transitionDelay: `${index * 50}ms`,
              }}
            >
              <div className="flex flex-col items-center">
                <div className="flex flex-col items-center">
                  <div className="text-foreground text-3xl leading-none font-semibold sm:text-4xl md:text-5xl">
                    {stat.topLine}
                  </div>
                  <div className="text-foreground mt-0.5 text-3xl leading-none font-semibold sm:mt-1 sm:text-4xl md:text-5xl">
                    {stat.bottomLine}
                  </div>
                </div>
                <p className="text-muted-foreground mt-3 max-w-xs text-center text-xs sm:mt-4 sm:text-sm">
                  {stat.label}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
})

SectionStatsOptimized.displayName = "SectionStatsOptimized"

export default SectionStatsOptimized
