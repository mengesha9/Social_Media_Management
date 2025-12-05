"use client"

import { cn } from "@/utils/ui/utils"
import { CalendarDaysIcon, LayoutDashboardIcon, TrendingUpIcon } from "lucide-react"
import Image from "next/image"
import { memo, useCallback, useEffect, useRef, useState } from "react"

const carouselItems = [
  {
    id: "manage",
    icon: LayoutDashboardIcon,
    title: "Manage",
    subtitle: "Control multiple twins from one dashboard",
    heading: "Manage multiple client personas from one dashboard",
    description:
      "Deploy, monitor, and control AI personas across client accounts and platforms. Built for agencies managing portfolios at scale.",
    image: "/branding/internal/landing/manage-section.png",
  },
  {
    id: "schedule",
    icon: CalendarDaysIcon,
    title: "Schedule",
    subtitle: "Plan content weeks ahead",
    heading: "Schedule your content calendar weeks and months in advance",
    description:
      "Smart AI analysis ensures every post matches your client's authentic voice. Plan the entire content strategy while your agent handles the execution flawlessly.",
    image: "/branding/internal/landing/schedule.png",
  },
  {
    id: "grow",
    icon: TrendingUpIcon,
    title: "Grow",
    subtitle: "Track growth and engagement",
    heading: "Scale client success with intelligent growth management",
    description:
      "Industry leading visibility, scalable social engagement, and effortless analytics. Scale your client accounts with data-driven insights and complete operational control.",
    image: "/branding/internal/landing/grow-screenshot.png",
  },
]

const CarouselNavButton = memo(function CarouselNavButton({
  item,
  isActive,
  onClick,
}: {
  item: (typeof carouselItems)[0]
  isActive: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg px-2 py-1.5 transition-all duration-200 sm:px-2.5",
        isActive
          ? "bg-primary/10 text-primary"
          : "hover:bg-muted/50 text-muted-foreground hover:text-foreground",
      )}
    >
      <item.icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
      <p className="text-[11px] font-medium whitespace-nowrap sm:text-xs">{item.title}</p>
    </button>
  )
})

export default function SectionCarouselProgressive() {
  const [activeIndex, setActiveIndex] = useState(0)
  const [isAutoPlaying, setIsAutoPlaying] = useState(true)
  const [isVisible, setIsVisible] = useState(false)
  const [imagesLoaded, setImagesLoaded] = useState(false)
  const [textVisible, setTextVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  // Show text immediately when component mounts
  useEffect(() => {
    setTextVisible(true)
  }, [])

  // Use Intersection Observer for visibility
  useEffect(() => {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            // Start loading images after a brief delay
            setTimeout(() => setImagesLoaded(true), 150)
          }
        })
      },
      { threshold: 0.1 },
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

  const currentItem = carouselItems[activeIndex]

  return (
    <section
      ref={containerRef}
      className="flex w-full justify-center px-0 pt-2 pb-4 sm:px-6 sm:pt-4 sm:pb-6 lg:px-8 lg:pt-8 lg:pb-8"
    >
      <div className="flex w-full max-w-7xl flex-col items-center">
        <div className="flex w-full flex-col px-4 sm:px-0">
          {/* Carousel images - appears first */}
          <div className="relative w-full" role="region" aria-roledescription="carousel">
            <div className="relative">
              {/* Placeholder skeleton while images load */}
              {!imagesLoaded && (
                <div className="absolute inset-0 z-10 flex items-center justify-center">
                  <div className="bg-muted h-[200px] w-full animate-pulse rounded-xl sm:h-[350px] md:h-[462px]" />
                </div>
              )}
              <div
                className={`overflow-hidden rounded-xl transition-opacity duration-700 ${
                  imagesLoaded ? "opacity-100" : "opacity-0"
                }`}
              >
                <div
                  className="flex transition-transform duration-300 ease-out"
                  style={{
                    transform: `translateX(-${activeIndex * 100}%)`,
                    willChange: "transform",
                  }}
                >
                  {carouselItems.map((item, index) => (
                    <div
                      key={item.id}
                      className="min-w-full shrink-0 grow-0 basis-full"
                      role="group"
                      aria-roledescription="slide"
                    >
                      <div className="relative flex h-full flex-col items-center gap-0 p-0">
                        <div className="relative flex h-[200px] w-full overflow-hidden border shadow-xl sm:h-[350px] md:h-[462px]">
                          {imagesLoaded && (
                            <Image
                              alt={item.heading}
                              loading={index === 0 ? "eager" : "lazy"}
                              width={2160}
                              height={1440}
                              className="h-full w-full object-cover object-top"
                              src={item.image}
                              priority={index === 0}
                              quality={index === 0 ? 90 : 75}
                              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1200px"
                              placeholder="blur"
                              blurDataURL="data:image/jpeg;base64,/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAf/xAAhEAACAQMDBQAAAAAAAAAAAAABAgMABAUGIWEREiMxUf/EABUBAQEAAAAAAAAAAAAAAAAAAAMF/8QAGhEAAgIDAAAAAAAAAAAAAAAAAAECEgMRkf/aAAwDAQACEQMRAD8AltJagyeH0AthI5xdrLcNM91BF5pX2HaH9bcfaSXWGaRmknyJckliyjqTzSlT54b6bk+h0R//2Q=="
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Navigation buttons - fade in after text */}
              <div
                className={`absolute bottom-0 left-1/2 z-20 -translate-x-1/2 translate-y-1/2 transform transition-all duration-700 ${
                  textVisible ? "scale-100 opacity-100" : "scale-95 opacity-0"
                }`}
                style={{ transitionDelay: "400ms" }}
              >
                <div className="bg-background/95 border-border/50 inline-flex items-center justify-center gap-1 rounded-xl border px-2 py-1.5 shadow-2xl backdrop-blur-sm sm:gap-1.5 sm:px-2.5 sm:py-2">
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
          </div>

          {/* Text content - appears after carousel with fade-in */}
          <div
            className={`mt-12 transition-all duration-700 sm:mt-24 ${
              textVisible ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0"
            }`}
            style={{ transitionDelay: "200ms" }}
          >
            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-300 ease-out"
                style={{
                  transform: `translateX(-${activeIndex * 100}%)`,
                  willChange: "transform",
                }}
              >
                {carouselItems.map((item) => (
                  <div key={item.id} className="min-w-full shrink-0 grow-0 basis-full">
                    <div className="mx-auto flex max-w-screen-md flex-col space-y-3 px-2 text-center text-balance sm:space-y-4 sm:px-4 md:space-y-6">
                      <h2 className="text-xl font-medium tracking-tight sm:text-2xl md:text-4xl">
                        {item.heading}
                      </h2>
                      <p className="text-muted-foreground text-center text-sm sm:text-base md:text-lg">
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
    </section>
  )
}
