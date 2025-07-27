"use client"

import React, { useState, useEffect, useRef, memo } from "react"
import { cn } from "@/utils/ui/utils"
import { 
  LayoutDashboardIcon, 
  CalendarDaysIcon, 
  TrendingUpIcon 
} from "lucide-react"
import Image from "next/image"
import { useInView } from "motion/react"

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

const CarouselNavButton = memo(function CarouselNavButton({ item, isActive, onClick }: { item: typeof carouselItems[0], isActive: boolean, onClick: () => void }) {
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
      <p className="hidden text-[9px] leading-tight max-w-[80px] text-center">{item.subtitle}</p>
    </button>
  )
})

export default function SectionCarousel() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isAutoPlaying, setIsAutoPlaying] = useState(true)
  const [scrollProgress, setScrollProgress] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const isInView = useInView(containerRef, { once: true, margin: "-100px" })
  
  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current || !isInView) return
      
      const rect = containerRef.current.getBoundingClientRect()
      const windowHeight = window.innerHeight
      const elementTop = rect.top
      const elementHeight = rect.height
      
      // Calculate scroll progress (0 to 1)
      // Start scaling when carousel enters viewport, complete when it reaches center
      const scrollStart = windowHeight - elementHeight * 0.2
      const scrollDistance = windowHeight * 0.6
      const progress = Math.max(0, Math.min(1, (scrollStart - elementTop) / scrollDistance))
      setScrollProgress(progress)
    }
    
    if (isInView) {
      window.addEventListener('scroll', handleScroll, { passive: true })
      handleScroll() // Initial calculation
    }
    
    return () => window.removeEventListener('scroll', handleScroll)
  }, [isInView])

  useEffect(() => {
    if (!isAutoPlaying) return

    const interval = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % carouselItems.length)
    }, 5000)

    return () => clearInterval(interval)
  }, [isAutoPlaying])

  // Calculate scale based on scroll progress (0.75 to 1)
  const scale = 0.75 + (scrollProgress * 0.25)
  // Calculate vertical translation based on scroll progress
  const translateY = isInView ? (1 - scrollProgress) * 40 : 20

  return (
    <section ref={containerRef} className="w-full flex justify-center px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4 pb-4 sm:pb-6 lg:pt-8 lg:pb-8">
      <div 
        className={`w-full max-w-7xl flex flex-col items-center gpu-layer transition-all duration-700 ease-out ${
          isInView ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          transform: `translateY(${translateY}px) scale(${scale})`,
          transformOrigin: 'center top'
        }}
      >
        <div className="flex flex-col">
          <div style={{ transform: "none" }}>
            <div className="relative w-full" role="region" aria-roledescription="carousel">
              <div className="relative">
                <div className="overflow-hidden">
                  <div className="flex -ml-4 p-0 gpu-layer" style={{ transform: `translate3d(-${activeIndex * 100}%, 0px, 0px)`, transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)" }}>
                    {carouselItems.map((item, index) => (
                      <div key={item.id} role="group" aria-roledescription="slide" className="min-w-0 shrink-0 grow-0 basis-full pl-4">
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
                <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2 z-20">
                  <div className="inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 py-1.5 sm:py-2 bg-background/95 backdrop-blur-sm rounded-xl shadow-2xl border border-border/50">
                    {carouselItems.map((navItem, navIndex) => (
                      <CarouselNavButton
                        key={navItem.id}
                        item={navItem}
                        isActive={navIndex === activeIndex}
                        onClick={() => {
                          setActiveIndex(navIndex)
                          setIsAutoPlaying(false)
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-12 sm:mt-24">
                <div className="overflow-hidden">
                  <div className="flex -ml-4 p-0 gpu-layer" style={{ transform: `translate3d(-${activeIndex * 100}%, 0px, 0px)`, transition: "transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)" }}>
                    {carouselItems.map((item, index) => (
                      <div key={item.id} className="min-w-0 shrink-0 grow-0 basis-full pl-4">
                        <div className="flex flex-col space-y-3 sm:space-y-4 md:space-y-8 text-balance max-w-screen-md text-center mx-auto">
                          <span className="text-xl sm:text-2xl md:text-4xl font-medium tracking-tight px-2 sm:px-0">{item.heading}</span>
                          <p className="text-muted-foreground text-center text-sm sm:text-base md:text-lg px-2 sm:px-0">{item.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}