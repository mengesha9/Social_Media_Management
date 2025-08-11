"use client"

import React, { useState, useEffect, useRef, memo, useCallback } from "react"
import { cn } from "@/utils/ui/utils"
import { 
  LayoutDashboardIcon, 
  CalendarDaysIcon, 
  TrendingUpIcon 
} from "lucide-react"
import Image from "next/image"

const carouselItems = [
  {
    id: "manage",
    icon: LayoutDashboardIcon,
    title: "Manage",
    subtitle: "Control multiple twins from one dashboard",
    heading: "Effortlessly manage all your digital twins in one powerful command center",
    description: "Perfect for agencies and founders - deploy, monitor, and control multiple AI twins across different accounts and platforms from a single intuitive dashboard.",
    image: "/branding/internal/landing/manage-section.png"
  },
  {
    id: "schedule",
    icon: CalendarDaysIcon,
    title: "Schedule",
    subtitle: "Plan content weeks ahead",
    heading: "Schedule your content calendar weeks and months in advance",
    description: "Smart AI analysis ensures every post matches your authentic voice. Plan your entire content strategy while your twins handle the execution flawlessly.",
    image: "/branding/internal/landing/schedule.png"
  },
  {
    id: "grow",
    icon: TrendingUpIcon,
    title: "Grow",
    subtitle: "Track growth and engagement",
    heading: "Control and accelerate your account growth from one unified timeline",
    description: "Visualize your growth trajectory, track engagement metrics, and fine-tune your strategy. Watch your influence expand while maintaining complete control.",
    image: "/branding/internal/landing/grow-screenshot.png"
  }
]

const CarouselNavButton = memo(function CarouselNavButton({ 
  item, 
  isActive, 
  onClick 
}: { 
  item: typeof carouselItems[0], 
  isActive: boolean, 
  onClick: () => void 
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex flex-col items-center justify-center gap-0.5 px-2 sm:px-2.5 py-1.5 rounded-lg transition-all duration-200 cursor-pointer min-w-0",
        isActive
          ? "bg-primary/10 text-primary" 
          : "hover:bg-muted/50 text-muted-foreground hover:text-foreground"
      )}
    >
      <item.icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
      <p className="text-[11px] sm:text-xs font-medium whitespace-nowrap">{item.title}</p>
    </button>
  )
})

export default function SectionCarouselOptimized() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isAutoPlaying, setIsAutoPlaying] = useState(true)
  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)
  
  // Use Intersection Observer for visibility
  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          setIsVisible(entry.isIntersecting)
        })
      },
      { threshold: 0.1 }
    )

    if (containerRef.current) {
      observerRef.current.observe(containerRef.current)
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }
    }
  }, [])

  // Auto-play only when visible
  useEffect(() => {
    if (!isAutoPlaying || !isVisible) return

    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % carouselItems.length)
    }, 5000)

    return () => clearInterval(interval)
  }, [isAutoPlaying, isVisible])

  const handleNavClick = useCallback((index: number) => {
    setActiveIndex(index)
    setIsAutoPlaying(false)
  }, [])

  return (
    <section 
      ref={containerRef} 
      className="w-full flex justify-center px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-4 sm:pb-6 lg:pt-8 lg:pb-8"
    >
      <div className="w-full max-w-7xl flex flex-col items-center">
        <div className="flex flex-col w-full">
          <div className="relative w-full" role="region" aria-roledescription="carousel">
            <div className="relative">
              <div className="overflow-hidden">
                <div 
                  className="flex transition-transform duration-300 ease-out"
                  style={{ 
                    transform: `translateX(-${activeIndex * 100}%)`,
                    willChange: 'transform'
                  }}
                >
                  {carouselItems.map((item, index) => (
                    <div 
                      key={item.id} 
                      className="min-w-full shrink-0"
                      role="group" 
                      aria-roledescription="slide"
                    >
                      <div className="relative h-full p-0 flex flex-col items-center gap-0">
                        <div className="relative flex shadow-xl border w-full rounded-xl overflow-hidden h-[200px] sm:h-[350px] md:h-[462px]">
                          <Image
                            alt={item.heading}
                            loading={index === 0 ? "eager" : "lazy"}
                            width={2160}
                            height={1440}
                            className="w-full h-full object-cover object-top"
                            src={item.image}
                            priority={index === 0}
                            quality={index === 0 ? 90 : 75}
                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
                            placeholder="blur"
                            blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              
              {/* Navigation buttons */}
              <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 z-20">
                <div className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 bg-background/95 backdrop-blur-sm rounded-xl shadow-2xl border border-border/50">
                  {carouselItems.map((navItem, navIndex) => (
                    <CarouselNavButton
                      key={navItem.id}
                      item={navItem}
                      isActive={navIndex === activeIndex}
                      onClick={() => handleNavClick(navIndex)}
                    />
                  ))}
                </div>
              </div>
            </div>
            
            {/* Text content */}
            <div className="mt-12 sm:mt-24">
              <div className="overflow-hidden">
                <div 
                  className="flex transition-transform duration-300 ease-out"
                  style={{ 
                    transform: `translateX(-${activeIndex * 100}%)`,
                    willChange: 'transform'
                  }}
                >
                  {carouselItems.map((item) => (
                    <div key={item.id} className="min-w-full shrink-0">
                      <div className="flex flex-col space-y-3 sm:space-y-4 md:space-y-8 text-balance max-w-screen-md text-center mx-auto">
                        <h2 className="text-xl sm:text-2xl md:text-4xl font-medium tracking-tight px-2 sm:px-0">
                          {item.heading}
                        </h2>
                        <p className="text-muted-foreground text-center text-sm sm:text-base md:text-lg px-2 sm:px-0">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}