"use client"

import React, { memo, useEffect, useRef, useState } from "react"

const stats = [
  {
    topLine: "100,000+",
    bottomLine: "Posts",
    label: "Analyzed"
  },
  {
    topLine: "$2.5M+",
    bottomLine: "in Pipeline",
    label: "Value"
  },
  {
    topLine: "6 to 1,200",
    bottomLine: "Followers",
    label: "in Three Weeks"
  }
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
      { threshold: 0.1 }
    )

    if (sectionRef.current) {
      observer.observe(sectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={sectionRef}
      className="pt-8 pb-6 sm:pt-6 sm:pb-6 lg:pt-8 lg:pb-8 flex justify-center"
    >
      
      <div className="w-full max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="items-center grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 sm:gap-6 lg:gap-12 justify-center mx-auto">
          {stats.map((stat, index) => (
            <div
              key={stat.label}
              className={`text-center transition-all duration-500 ${isVisible
                  ? 'opacity-100 translate-y-0'
                  : 'opacity-0 translate-y-4'
                }`}
              style={{
                transitionDelay: `${index * 50}ms`
              }}
            >
              <div className="flex flex-col items-center">
                <div className="flex flex-col items-center">
                  <div className="text-3xl sm:text-4xl md:text-5xl font-semibold text-foreground leading-none">
                    {stat.topLine}
                  </div>
                  <div className="text-3xl sm:text-4xl md:text-5xl font-semibold text-foreground leading-none mt-0.5 sm:mt-1">
                    {stat.bottomLine}
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground text-center mt-2 sm:mt-3">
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

SectionStatsOptimized.displayName = 'SectionStatsOptimized'

export default SectionStatsOptimized