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

// Optimize the animations component to only render beams when in view and disconnect observer when no longer needed
const Content1 = React.memo(() => {
  const [isVisible, containerRef] = useIntersectionObserver(0.1, true)
  const div1Ref = useRef<HTMLDivElement>(null)
  const div2Ref = useRef<HTMLDivElement>(null)
  const div3Ref = useRef<HTMLDivElement>(null)
  const div6Ref = useRef<HTMLDivElement>(null)
  const div7Ref = useRef<HTMLDivElement>(null)

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden p-4"
      ref={containerRef}
    >
      <div className="flex size-full max-w-lg flex-col items-center justify-between gap-5">
        <div className="flex justify-center">
          <Circle ref={div7Ref}>
            <UserIcon
              className="h-6 w-6"
              stroke="currentColor"
              strokeWidth={2}
            />
          </Circle>
        </div>
        <div className="flex justify-center">
          <Circle ref={div6Ref} className="size-16">
            <img
              src="/branding/internal/landing/squib_cpu2.png"
              alt="squib_cpu"
              className="h-full w-full scale-200"
            />
          </Circle>
        </div>
        <div className="flex flex-row justify-center gap-2">
          {/* Reduced number of circles from 5 to 3 */}
          <Circle ref={div1Ref}>
            <UserIcon
              className="h-6 w-6"
              stroke="currentColor"
              strokeWidth={2}
            />
          </Circle>
          <Circle ref={div2Ref}>
            <UserIcon
              className="h-6 w-6"
              stroke="currentColor"
              strokeWidth={2}
            />
          </Circle>
          <Circle ref={div3Ref}>
            <UserIcon
              className="h-6 w-6"
              stroke="currentColor"
              strokeWidth={2}
            />
          </Circle>
        </div>
      </div>
      {isVisible && (
        <Suspense fallback={null}>
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div1Ref}
            toRef={div6Ref}
            reverse={true}
            curvature={20}
            duration={2}
            delay={0}
            repeatDelay={0}
          />
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div2Ref}
            toRef={div6Ref}
            reverse={true}
            curvature={0}
            duration={2}
            delay={0.6}
            repeatDelay={0}
          />
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div3Ref}
            toRef={div6Ref}
            reverse={true}
            curvature={-20}
            duration={2}
            delay={1.2}
            repeatDelay={0}
          />
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div6Ref}
            toRef={div7Ref}
            reverse={true}
            curvature={0}
            duration={2}
            delay={0}
            repeatDelay={1}
          />
        </Suspense>
      )}
    </div>
  )
})

// Greatly reduce the number of notifications and optimize rendering
const Content2 = React.memo(() => {
  const [isVisible, containerRef] = useIntersectionObserver(0.1, true)

  // Define a proper interface for notification items
  interface NotificationItem {
    name: string
    description: string
    location: string
    industry: string
    buyingIntent: string
    profilePic: string
    time: string
  }

  // Significantly reduced the number of notifications to improve performance
  const notifications: NotificationItem[] = React.useMemo(
    () => [
      {
        name: "Oliver Mildenhall",
        description: "Founder",
        location: "New York City",
        industry: "FinTech",
        buyingIntent: "High",
        profilePic: "/branding/internal/landing/squib_cpu2.png",
        time: "15m ago",
      },
      {
        name: "Cam Saylor",
        description: "CEO and Founder",
        location: "New York City",
        industry: "SaaS",
        buyingIntent: "High",
        profilePic: "/branding/internal/landing/squib_cpu2.png",
        time: "10m ago",
      },
      {
        name: "Phoebe Rose",
        description: "Account Executive",
        location: "Miami",
        industry: "Technology",
        buyingIntent: "Medium",
        profilePic: "/branding/internal/landing/squib_cpu2.png",
        time: "5m ago",
      },
      {
        name: "Jon Kestenbaum",
        description: "Entrepreneur",
        location: "New York City",
        industry: "WorkTech",
        buyingIntent: "High",
        profilePic: "/branding/internal/landing/squib_cpu2.png",
        time: "2m ago",
      },
    ],
    []
  )

  // Create only 3 copies instead of 8 to reduce rendering load - 12 total items
  const extendedNotifications = React.useMemo(
    () => Array.from({ length: 3 }, () => notifications).flat(),
    [notifications]
  )

  // Memoize notification component to prevent re-renders
  const Notification = React.memo(
    ({
      name,
      description,
      location,
      industry,
      buyingIntent,
      profilePic,
      time,
    }: NotificationItem) => {
      return (
        <figure
          className={cn(
            "relative mx-auto min-h-fit w-full max-w-full overflow-hidden rounded-xl p-2.5 sm:w-8/9 sm:max-w-[400px] sm:rounded-2xl sm:p-4",
            "transition-all duration-200 ease-in-out hover:scale-[103%]",
            "border-1 border-neutral-200 bg-white [box-shadow:0_0_0_1px_rgba(0,0,0,.03),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)]",
            "transform-gpu dark:bg-transparent dark:[box-shadow:0_-20px_80px_-20px_#ffffff1f_inset] dark:backdrop-blur-md dark:[border:1px_solid_rgba(255,255,255,.1)]"
          )}
        >
          <div className="flex flex-row items-start gap-2 sm:gap-3">
            <div className="flex-shrink-0">
              <div className="size-10 overflow-hidden rounded-full border border-gray-200 bg-gray-100 sm:size-12">
                <img
                  src={profilePic}
                  alt={`${name}'s profile`}
                  className="size-full object-cover"
                />
              </div>
            </div>
            <div className="flex flex-1 flex-col overflow-hidden">
              <div className="flex flex-row items-center justify-between">
                <figcaption className="truncate text-base font-medium text-gray-900 sm:text-lg dark:text-white">
                  {name}
                </figcaption>
                <span className="text-xs whitespace-nowrap text-gray-500">
                  {time}
                </span>
              </div>
              <p className="truncate text-xs font-normal text-gray-700 sm:text-sm dark:text-white/60">
                {description}
              </p>

              {/* Info & Intent Section - Complete Restructure */}
              <div className="mt-1 flex flex-col gap-2">
                {/* Location & Industry */}
                <div className="flex flex-col space-y-0.5">
                  <div className="flex items-center text-gray-600 dark:text-gray-400">
                    <span className="text-xs">
                      <span className="font-medium">Location:</span> {location}
                    </span>
                  </div>
                  <div className="flex items-center text-gray-600 dark:text-gray-400">
                    <span className="text-xs">
                      <span className="font-medium">Industry:</span> {industry}
                    </span>
                  </div>
                </div>

                {/* Intent Badge - Always on its own line */}
                <div className="flex">
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                      buyingIntent === "High"
                        ? "bg-green-100 text-green-800 dark:bg-green-800/30 dark:text-green-400"
                        : buyingIntent === "Medium"
                          ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-800/30 dark:text-yellow-400"
                          : "bg-gray-100 text-gray-800 dark:bg-gray-800/30 dark:text-gray-400"
                    )}
                  >
                    {buyingIntent} Intent
                  </span>
                </div>
              </div>
            </div>
          </div>
        </figure>
      )
    }
  )

  const LIST_DELAY = 1400

  return (
    <div
      className="flex h-full w-full items-center justify-center p-2 sm:p-4"
      ref={containerRef}
    >
      <div className="relative flex h-full w-full flex-col overflow-hidden">
        {isVisible && (
          <Suspense fallback={<Skeleton className="h-full w-full" />}>
            <AnimatedList
              className="px-1 sm:px-2"
              delay={LIST_DELAY}
              loop={true}
            >
              {extendedNotifications.map((item, idx) => (
                <Notification {...item} key={idx} />
              ))}
            </AnimatedList>
          </Suspense>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 dark:from-black/50"></div>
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
        name: "Lead Generation Agents",
        description:
          "Convert your social media audience into pipeline-ready leads with zero manual research.",
        href: "/",
        background: null,
        className: "sm:col-span-1 md:col-span-1 row-span-2",
        customContent: <Content1 />,
      },
      {
        Icon: AdjustmentsVerticalIcon,
        name: "Enrichment Agents",
        description:
          "Instantly turn raw contacts into rich, actionable profiles at scale. Gain insights like you've never seen before.",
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
          "Pinpoint high intent leads, hiding in your audience, then route them directly to your sales team.",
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
            Agents That Know, Grow, and Close
          </h2>
          <p className="mx-auto mt-3 mb-20 max-w-2xl text-lg text-neutral-500 dark:text-neutral-400">
            Launch agents that build your presence, capture your hottest leads,
            and convert them with enrichment that feels like magic.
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

const Icons = {
  notion: () => (
    <svg
      width="24"
      height="24"
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M6.017 4.313l55.333 -4.087c6.797 -0.583 8.543 -0.19 12.817 2.917l17.663 12.443c2.913 2.14 3.883 2.723 3.883 5.053v68.243c0 4.277 -1.553 6.807 -6.99 7.193L24.467 99.967c-4.08 0.193 -6.023 -0.39 -8.16 -3.113L3.3 79.94c-2.333 -3.113 -3.3 -5.443 -3.3 -8.167V11.113c0 -3.497 1.553 -6.413 6.017 -6.8z"
        fill="#ffffff"
      />
      <path
        d="M61.35 0.227l-55.333 4.087C1.553 4.7 0 7.617 0 11.113v60.66c0 2.723 0.967 5.053 3.3 8.167l13.007 16.913c2.137 2.723 4.08 3.307 8.16 3.113l64.257 -3.89c5.433 -0.387 6.99 -2.917 6.99 -7.193V20.64c0 -2.21 -0.873 -2.847 -3.443 -4.733L74.167 3.143c-4.273 -3.107 -6.02 -3.5 -12.817 -2.917zM25.92 19.523c-5.247 0.353 -6.437 0.433 -9.417 -1.99L8.927 11.507c-0.77 -0.78 -0.383 -1.753 1.557 -1.947l53.193 -3.887c4.467 -0.39 6.793 1.167 8.54 2.527l9.123 6.61c0.39 0.197 1.36 1.36 0.193 1.36l-54.933 3.307 -0.68 0.047zM19.803 88.3V30.367c0 -2.53 0.777 -3.697 3.103 -3.893L86 22.78c2.14 -0.193 3.107 1.167 3.107 3.693v57.547c0 2.53 -0.39 4.67 -3.883 4.863l-60.377 3.5c-3.493 0.193 -5.043 -0.97 -5.043 -4.083zm59.6 -54.827c0.387 1.75 0 3.5 -1.75 3.7l-2.91 0.577v42.773c-2.527 1.36 -4.853 2.137 -6.797 2.137 -3.107 0 -3.883 -0.973 -6.21 -3.887l-19.03 -29.94v28.967l6.02 1.363s0 3.5 -4.857 3.5l-13.39 0.777c-0.39 -0.78 0 -2.723 1.357 -3.11l3.497 -0.97v-38.3L30.48 40.667c-0.39 -1.75 0.58 -4.277 3.3 -4.473l14.367 -0.967 19.8 30.327v-26.83l-5.047 -0.58c-0.39 -2.143 1.163 -3.7 3.103 -3.89l13.4 -0.78z"
        fill="#000000"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  ),
  openai: () => (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  ),
  googleDrive: () => (
    <svg
      width="24"
      height="24"
      viewBox="0 0 87.3 78"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z"
        fill="#0066da"
      />
      <path
        d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z"
        fill="#00ac47"
      />
      <path
        d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z"
        fill="#ea4335"
      />
      <path
        d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z"
        fill="#00832d"
      />
      <path
        d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z"
        fill="#2684fc"
      />
      <path
        d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z"
        fill="#ffba00"
      />
    </svg>
  ),
  whatsapp: () => (
    <svg
      width="24"
      height="24"
      viewBox="0 0 175.216 175.552"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient
          id="b"
          x1="85.915"
          x2="86.535"
          y1="32.567"
          y2="137.092"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#57d163" />
          <stop offset="1" stopColor="#23b33a" />
        </linearGradient>
      </defs>
      <path
        d="M87.184 25.227c-33.733 0-61.166 27.423-61.178 61.13a60.98 60.98 0 0 0 9.349 32.535l1.455 2.312-6.179 22.559 23.146-6.069 2.235 1.324c9.387 5.571 20.15 8.518 31.126 8.524h.023c33.707 0 61.14-27.426 61.153-61.135a60.75 60.75 0 0 0-17.895-43.251 60.75 60.75 0 0 0-43.235-17.929z"
        fill="url(#b)"
      />
      <path
        d="M68.772 55.603c-1.378-3.061-2.828-3.123-4.137-3.176l-3.524-.043c-1.226 0-3.218.46-4.902 2.3s-6.435 6.287-6.435 15.332 6.588 17.785 7.506 19.013 12.718 20.381 31.405 27.75c15.529 6.124 18.689 4.906 22.061 4.6s10.877-4.447 12.408-8.74 1.532-7.971 1.073-8.74-1.685-1.226-3.525-2.146-10.877-5.367-12.562-5.981-2.91-.919-4.137.921-4.746 5.979-5.819 7.206-2.144 1.381-3.984.462-7.76-2.861-14.784-9.124c-5.465-4.873-9.154-10.891-10.228-12.73s-.114-2.835.808-3.751c.825-.824 1.838-2.147 2.759-3.22s1.224-1.84 1.836-3.065.307-2.301-.153-3.22-4.032-10.011-5.666-13.647"
        fill="#ffffff"
        fillRule="evenodd"
      />
    </svg>
  ),
  googleDocs: () => (
    <svg
      width="24"
      height="24"
      viewBox="0 0 47 65"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M29.375,0 L4.40625,0 C1.9828125,0 0,1.99431818 0,4.43181818 L0,60.5681818 C0,63.0056818 1.9828125,65 4.40625,65 L42.59375,65 C45.0171875,65 47,63.0056818 47,60.5681818 L47,17.7272727 L29.375,0 Z"
        fill="#4285F4"
      />
      <path
        d="M11.75,47.2727273 L35.25,47.2727273 L35.25,44.3181818 L11.75,44.3181818 L11.75,47.2727273 Z M11.75,53.1818182 L29.375,53.1818182 L29.375,50.2272727 L11.75,50.2272727 L11.75,53.1818182 Z M11.75,32.5 L11.75,35.4545455 L35.25,35.4545455 L35.25,32.5 L11.75,32.5 Z M11.75,41.3636364 L35.25,41.3636364 L35.25,38.4090909 L11.75,38.4090909 L11.75,41.3636364 Z"
        fill="#F1F1F1"
      />
      <path
        d="M29.375,0 L29.375,13.2954545 C29.375,15.7440341 31.3467969,17.7272727 33.78125,17.7272727 L47,17.7272727 L29.375,0 Z"
        fill="#A1C2FA"
      />
    </svg>
  ),
  messenger: () => (
    <svg
      width="24"
      height="24"
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
    >
      <radialGradient
        id="messenger_gradient"
        cx="11.087"
        cy="7.022"
        r="47.612"
        gradientTransform="matrix(1 0 0 -1 0 50)"
        gradientUnits="userSpaceOnUse"
      >
        <stop offset="0" stopColor="#1292ff"></stop>
        <stop offset=".079" stopColor="#2982ff"></stop>
        <stop offset=".23" stopColor="#4e69ff"></stop>
        <stop offset=".351" stopColor="#6559ff"></stop>
        <stop offset=".428" stopColor="#6d53ff"></stop>
        <stop offset=".754" stopColor="#df47aa"></stop>
        <stop offset=".946" stopColor="#ff6257"></stop>
      </radialGradient>
      <path
        fill="url(#messenger_gradient)"
        d="M44,23.5C44,34.27,35.05,43,24,43c-1.651,0-3.25-0.194-4.784-0.564	c-0.465-0.112-0.951-0.069-1.379,0.145L13.46,44.77C12.33,45.335,11,44.513,11,43.249v-4.025c0-0.575-0.257-1.111-0.681-1.499	C6.425,34.165,4,29.11,4,23.5C4,12.73,12.95,4,24,4S44,12.73,44,23.5z"
      />
      <path
        fill="#ffffff"
        d="M34.394,18.501l-5.7,4.22c-0.61,0.46-1.44,0.46-2.04,0.01L22.68,19.74	c-1.68-1.25-4.06-0.82-5.19,0.94l-1.21,1.89l-4.11,6.68c-0.6,0.94,0.55,2.01,1.44,1.34l5.7-4.22c0.61-0.46,1.44-0.46,2.04-0.01	l3.974,2.991c1.68,1.25,4.06,0.82,5.19-0.94l1.21-1.89l4.11-6.68C36.434,18.901,35.284,17.831,34.394,18.501z"
      />
    </svg>
  ),
  user: () => (
    <UserIcon className="h-6 w-6" stroke="currentColor" strokeWidth={2} />
  ),
}
