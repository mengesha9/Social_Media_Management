// TODO: Fix container to fit mobile view

import React, {
  useState,
  useRef,
  forwardRef,
  lazy,
  Suspense,
  useEffect,
} from "react"
import {
  UserIcon,
  UserCircleIcon,
  PresentationChartLineIcon,
  DocumentTextIcon,
  ChartPieIcon,
  AdjustmentsVerticalIcon,
} from "@heroicons/react/24/outline"

// Import social media icons
import TwitterIcon from "@/components/interface/brand-icons/twitter-icon"
import LinkedInIcon from "@/components/interface/brand-icons/linkedin-icon"
import InstagramIcon from "@/components/interface/brand-icons/instagram-icon"
import DiscordIcon from "@/components/interface/brand-icons/discord-icon"

import { BentoCard, BentoGrid } from "@/features/landing/components/bento-grid"
import { LazySection } from "./components/lazy-section"
import { cn } from "@/utils/ui/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardTitle, CardDescription } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"

// Lazily load heavy components
const AnimatedBeam = lazy(() =>
  import("./ui/animated-beam").then((mod) => ({ default: mod.AnimatedBeam }))
)
const AnimatedList = lazy(() =>
  import("./ui/animated-list").then((mod) => ({ default: mod.AnimatedList }))
)
const Carousel = lazy(() => import("./ui/carousel"))

// A lightweight Circle component for the network visualization
const Circle = forwardRef<
  HTMLDivElement,
  { className?: string; children?: React.ReactNode }
>(({ className, children }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        "border-border z-10 flex size-12 items-center justify-center rounded-full border-2 bg-white p-3 shadow-[0_0_20px_-12px_rgba(0,0,0,0.8)]",
        className
      )}
    >
      {children}
    </div>
  )
})

Circle.displayName = "Circle"

// First, improve the useIntersectionObserver hook to prevent memory leaks and be more efficient
const useIntersectionObserver = (threshold = 0.1, once = true) => {
  const [isVisible, setIsVisible] = useState(false)
  const ref = useRef(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  React.useEffect(() => {
    // If already visible and once=true, don't create a new observer
    if (once && isVisible) return

    // Create observer only if we don't already have one
    if (!observerRef.current) {
      observerRef.current = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            // If once is true, disconnect after becoming visible
            if (once && observerRef.current) {
              observerRef.current.disconnect()
              observerRef.current = null
            }
          } else if (!once) {
            setIsVisible(false)
          }
        },
        { threshold, rootMargin: "100px" }
      )
    }

    const currentElement = ref.current
    if (currentElement && observerRef.current) {
      observerRef.current.observe(currentElement)
    }

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }
    }
  }, [threshold, once, isVisible])

  return [isVisible, ref] as const
}

// Memoize the Content components to prevent unnecessary re-renders

const Content0 = React.memo(() => {
  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden p-4">
      <div className="flex flex-col items-center justify-center gap-2">
        <div className="flex flex-row items-center justify-center gap-2">
          {/* Replace Bot icons with social media icons */}
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <TwitterIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">Twitter</span>
            </span>
          </kbd>
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <LinkedInIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">Linkedin</span>
            </span>
          </kbd>
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <InstagramIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">Instagram</span>
            </span>
          </kbd>
        </div>
        <div className="flex flex-row items-center justify-center gap-2">
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <DiscordIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">
                Social Agents
              </span>
            </span>
          </kbd>
        </div>
      </div>
    </div>
  )
})

const Content1 = React.memo(() => {
  const cards = [
    {
      title: "Voice / Tone",
      description:
        "We build 1:1 digital twins that sound like you and grow your brand authentically.",
    },
    {
      title: "Autonomous Engagement",
      description:
        "Your agent can post, reply, and engage with your audience authentically to drive account growth.",
    },
    {
      title: "Custom Built Agents",
      description:
        "Our AI engineers work with you during our white glove onboarding process to build your digital twin.",
    },
    {
      title: "Any Funnel and CTA",
      description:
        "Our AI engineers work with you to build any funnel and CTA - more demos booked, more sign ups, more sales, etc.",
    },
  ]

  return (
    <div className="flex h-full max-h-[80vh] w-full flex-col items-center justify-between overflow-y-auto p-2 sm:max-h-none sm:overflow-visible sm:p-4">
      <div className="grid w-full grid-cols-1 gap-4 sm:h-full sm:grid-cols-2 sm:grid-rows-2 lg:grid-cols-2 lg:grid-rows-2 xl:grid-cols-2 xl:grid-rows-2">
        {cards.map((card, idx) => (
          <Card
            key={idx}
            className="flex h-full w-full transform flex-col items-start justify-normal rounded-lg bg-white/20 p-3 shadow-sm transition-transform hover:scale-102 hover:shadow-md"
          >
            <CardTitle className="mb-1 text-sm font-semibold text-neutral-800 sm:text-base lg:text-lg dark:text-neutral-200">
              {card.title}
            </CardTitle>
            <CardDescription className="text-xs text-neutral-600 sm:text-xs md:text-sm dark:text-neutral-400">
              {card.description}
            </CardDescription>
          </Card>
        ))}
      </div>
    </div>
  )
})

const Content2 = React.memo(() => {
  return (
    <div className="flex h-full w-full flex-col items-start justify-start space-y-4 p-6">
      <div className="w-full">
        <p className="mb-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
          Post Frequency
        </p>
        <Slider defaultValue={[95]} max={100} min={0} step={1} hoverPreview />
      </div>

      <div className="w-full">
        <p className="mb-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
          Reply Frequency
        </p>
        <Slider defaultValue={[80]} max={100} min={0} step={1} hoverPreview />
      </div>

      <div className="w-full">
        <p className="mb-2 text-sm font-medium text-neutral-600 dark:text-neutral-400">
          Interaction Level
        </p>
        <Slider defaultValue={[90]} max={100} min={0} step={1} hoverPreview />
      </div>
    </div>
  )
})

// Optimize the Content5 component to include the lead scanner functionality
const Content5 = React.memo(() => {
  const [isVisible, containerRef] = useIntersectionObserver(0.1, true)

  // Lead scanner state
  const [leads, setLeads] = useState<
    Array<{
      id: number
      x: number
      y: number
      isScanned: boolean
      canBeScanned: boolean
      rejected: boolean
    }>
  >([])
  const [currentLeadIndex, setCurrentLeadIndex] = useState<number>(0)
  const [scannerPosition, setScannerPosition] = useState({ x: 0, y: 0 })
  const [isPulsing, setIsPulsing] = useState(false)
  const [isComplete, setIsComplete] = useState(false)
  const [scanCount, setScanCount] = useState(0)

  // Generate random leads positions
  useEffect(() => {
    if (!isVisible) return

    const generateLeads = () => {
      const newLeads = []
      // Create 12 random leads
      for (let i = 0; i < 12; i++) {
        newLeads.push({
          id: i,
          x: 10 + Math.random() * 80, // 10-90% of container width
          y: 10 + Math.random() * 80, // 10-90% of container height
          isScanned: false,
          // Randomly determine if the lead can be converted (turned green) - 60% chance
          canBeScanned: Math.random() < 0.6,
          rejected: false,
        })
      }
      return newLeads
    }

    setLeads(generateLeads())
    setIsComplete(false)
    setScanCount(0)
  }, [isVisible])

  // Reset the scanning process
  const resetScanning = React.useCallback(() => {
    setLeads((prevLeads) =>
      prevLeads.map((lead) => ({
        ...lead,
        isScanned: false,
        rejected: false,
      }))
    )
    setCurrentLeadIndex(0)
    setIsComplete(false)
    setScanCount(0)

    // If we have leads, reset scanner position to the first lead
    if (leads.length > 0) {
      setScannerPosition({ x: leads[0].x, y: leads[0].y })
    }
  }, [leads])

  // Move scanner to next lead every 2 seconds
  useEffect(() => {
    if (!isVisible || leads.length === 0 || isComplete) return

    const moveScanner = () => {
      const nextIndex = (currentLeadIndex + 1) % leads.length
      const targetLead = leads[nextIndex]

      // Set scanner position to target lead
      setScannerPosition({ x: targetLead.x, y: targetLead.y })

      // Set pulsing effect
      setIsPulsing(true)

      // Mark lead as scanned after a short delay - only if it can be scanned
      setTimeout(() => {
        // Track when we've scanned all leads to start the reset process
        const newScanCount = scanCount + 1
        setScanCount(newScanCount)

        // Update the scanned state and mark as rejected if it can't be scanned
        setLeads((prevLeads) =>
          prevLeads.map((lead) =>
            lead.id === targetLead.id
              ? {
                  ...lead,
                  isScanned: lead.canBeScanned,
                  rejected: !lead.canBeScanned,
                }
              : lead
          )
        )
        setIsPulsing(false)

        // If we've gone through all leads, set as complete
        if (newScanCount >= leads.length) {
          setIsComplete(true)
        }
      }, 500)

      // Update current lead index
      setCurrentLeadIndex(nextIndex)
    }

    // Set initial position
    if (currentLeadIndex === 0 && scannerPosition.x === 0 && leads.length > 0) {
      setScannerPosition({ x: leads[0].x, y: leads[0].y })
    }

    const intervalId = setInterval(moveScanner, 2000)
    return () => clearInterval(intervalId)
  }, [
    isVisible,
    leads,
    currentLeadIndex,
    scannerPosition,
    scanCount,
    isComplete,
  ])

  // Auto reset when all leads have been scanned
  useEffect(() => {
    if (isComplete && isVisible) {
      const resetTimer = setTimeout(() => {
        resetScanning()
      }, 3000) // Wait 3 seconds before resetting

      return () => clearTimeout(resetTimer)
    }
  }, [isComplete, isVisible, resetScanning])

  return (
    <div
      className="flex h-full w-full items-center justify-center p-4"
      ref={containerRef}
    >
      {isVisible ? (
        <div className="relative h-full w-full overflow-hidden rounded-xl bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800">
          {/* Lead dots */}
          {leads.map((lead) => (
            <div
              key={lead.id}
              className={cn(
                "absolute h-3 w-3 rounded-full transition-colors duration-500",
                lead.isScanned
                  ? "bg-green-400 shadow-[0_0_10px_rgba(74,222,128,0.6)]"
                  : lead.rejected
                    ? "bg-gray-300 dark:bg-gray-600"
                    : "bg-gray-300 dark:bg-gray-600"
              )}
              style={{
                left: `${lead.x}%`,
                top: `${lead.y}%`,
                transform: "translate(-50%, -50%)",
              }}
            />
          ))}

          {/* Scanner circle */}
          <div
            className={cn(
              "absolute h-8 w-8 rounded-full bg-gradient-to-r from-[#9153C5] to-[#7e44b8] transition-all duration-500 ease-out",
              isPulsing && "scale-125 opacity-80"
            )}
            style={{
              left: `${scannerPosition.x}%`,
              top: `${scannerPosition.y}%`,
              transform: "translate(-50%, -50%)",
              boxShadow: "0 0 15px rgba(145, 83, 197, 0.4)",
            }}
          />
        </div>
      ) : (
        <Skeleton className="h-full w-full" />
      )}
    </div>
  )
})

// Optimize carousel to prevent unnecessary renders
const Content7 = React.memo(() => {
  const [isHovered, setIsHovered] = useState<boolean>(false)
  const [isVisible, containerRef] = useIntersectionObserver(0.1, true)

  // Use callback to prevent recreation on each render
  const handleMouseEnter = React.useCallback(() => setIsHovered(true), [])
  const handleMouseLeave = React.useCallback(() => setIsHovered(false), [])

  // Create simple loading fallback
  const LoadingFallback = React.memo(() => (
    <Skeleton className="h-full w-full" />
  ))

  return (
    <div
      className="flex h-full w-full items-center justify-center p-4"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      ref={containerRef}
    >
      {isVisible && (
        <Suspense fallback={<LoadingFallback />}>
          <Carousel
            baseWidth={175}
            baseHeight={200}
            autoplay={true}
            autoplayDelay={5000}
            fastAutoplayDelay={2000}
            pauseOnHover={true}
            loop={true}
            round={false}
            isCardHovered={isHovered}
          />
        </Suspense>
      )}
    </div>
  )
})

// Memoize the SectionBento component to prevent unnecessary re-renders
export const SectionBento = React.memo(function SectionBento() {
  // Define features inside the component so useMemo works properly
  const features = React.useMemo(
    () => [
      {
        Icon: PresentationChartLineIcon,
        name: "Social Media Agents",
        description:
          "Automate your presence with agents that sound like you and grow your brand effortlessly. Hands-free posting, replying, and engagement.",
        href: "/",
        background: null,
        className: "sm:col-span-1 md:col-span-1",
        customContent: <Content0 />,
      },
      {
        Icon: UserCircleIcon,
        name: "Your own digital persona",
        description:
          "We build 1 of 1 digital twins modeled by human behavior that grow your brand fully autonomously.",
        href: "/",
        background: null,
        className: "min-h-[280px] sm:col-span-1 md:col-span-1 row-span-2",
        customContent: <Content1 />,
      },
      {
        Icon: AdjustmentsVerticalIcon,
        name: "Complete Control",
        description:
          "Have complete control in your agent's actions. Approve, reject or run on YOLO mode.",
        href: "/",
        background: null,
        className: "sm:col-span-1 md:col-span-1",
        customContent: <Content2 />,
      },
      {
        Icon: DocumentTextIcon,
        name: "Templates",
        description:
          "Fast-track agent creation with pre-trained templates designed for specific industries or online personas.",
        href: "/",
        background: null,
        className: "sm:col-span-1 md:col-span-1",
        customContent: <Content7 />,
      },
      {
        Icon: ChartPieIcon,
        name: "Audience Analysis",
        description:
          "Engage with the right content at the right time, skipping the noise.",
        href: "/",
        background: null,
        className: "sm:col-span-1 md:col-span-1",
        customContent: <Content5 />,
      },
    ],
    []
  )

  // Use a higher threshold to ensure components are really on screen before loading
  return (
    <LazySection threshold={0.2}>
      <div
        id="about"
        className="relative z-10 mx-auto w-full max-w-7xl scroll-mt-20 px-4 py-12 pt-0 sm:py-24 sm:pt-28 md:py-24 md:pt-24"
      >
        <div className="mb-8 px-0 text-left sm:px-6 sm:text-center">
          <p className="mb-2 pb-2 text-left font-medium text-[#9153C5] sm:pb-0 sm:text-center">
            Everything Your Brand Needs
          </p>
          <h2 className="pb-3 text-3xl font-bold tracking-tight text-neutral-900 sm:pb-2 sm:text-4xl dark:text-neutral-100">
            Custom Built Digital Twins
          </h2>
          <p className="mx-auto mt-3 mb-20 max-w-2xl text-lg text-neutral-500 dark:text-neutral-400">
            Launch agents that grow your brand autonomously
          </p>
        </div>
        <BentoGrid className="grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <BentoCard key={feature.name} {...feature} />
          ))}
        </BentoGrid>
      </div>
    </LazySection>
  )
})
