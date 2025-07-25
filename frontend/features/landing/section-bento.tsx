import React, { useState, useRef, forwardRef, useEffect } from "react"
import {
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
import HoverArrow from "@/components/custom/hover-arrow"

import { BentoCard, BentoGrid } from "@/features/landing/components/bento-grid"
import { LazySection } from "./components/lazy-section"
import { cn } from "@/utils/ui/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardTitle, CardDescription } from "@/components/ui/card"
import { Slider } from "@/components/ui/slider"

// A lightweight Circle component for the network visualization
const Circle = forwardRef<
  HTMLDivElement,
  { className?: string; children?: React.ReactNode }
>(({ className, children }, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        "border-border bg-background z-10 flex size-12 items-center justify-center rounded-full border-2 p-3 shadow-[0_0_20px_-12px_rgba(0,0,0,0.8)]",
        className
      )}
      style={{ willChange: "transform" }}
    >
      {children}
    </div>
  )
})

Circle.displayName = "Circle"

// Improved useIntersectionObserver hook with better performance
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
        { threshold, rootMargin: "50px" } // Reduced rootMargin for better performance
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

// Optimized Content components with reduced animations

const Content0 = React.memo(() => {
  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden p-4">
      <div className="flex flex-col items-center justify-center gap-2">
        <div className="flex flex-row items-center justify-center gap-2">
          {/* Replace Bot icons with social media icons */}
          <kbd className="border-border bg-muted transform-gpu cursor-pointer rounded-[16px] border shadow-sm outline-hidden transition-all duration-150 hover:shadow-md active:shadow-none">
            <span className="bg-background text-muted-foreground z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] px-3 py-1 shadow-inner transition-all duration-150 active:translate-y-0 active:shadow-transparent">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <TwitterIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">Twitter</span>
            </span>
          </kbd>
          <kbd className="border-border bg-muted transform-gpu cursor-pointer rounded-[16px] border shadow-sm outline-hidden transition-all duration-150 hover:shadow-md active:shadow-none">
            <span className="bg-background text-muted-foreground z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] px-3 py-1 shadow-inner transition-all duration-150 active:translate-y-0 active:shadow-transparent">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <LinkedInIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">Linkedin</span>
            </span>
          </kbd>
          <kbd className="border-border bg-muted transform-gpu cursor-pointer rounded-[16px] border shadow-sm outline-hidden transition-all duration-150 hover:shadow-md active:shadow-none">
            <span className="bg-background text-muted-foreground z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] px-3 py-1 shadow-inner transition-all duration-150 active:translate-y-0 active:shadow-transparent">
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
          <kbd className="border-border bg-muted transform-gpu cursor-pointer rounded-[16px] border shadow-sm outline-hidden transition-all duration-150 hover:shadow-md active:shadow-none">
            <span className="bg-background text-muted-foreground z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] px-3 py-1 shadow-inner transition-all duration-150 active:translate-y-0 active:shadow-transparent">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <DiscordIcon className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">
                Discord Agent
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
            className="bg-background-elevated flex h-full w-full transform flex-col items-start justify-normal rounded-lg p-3 shadow-sm transition-all duration-300 hover:scale-105 hover:shadow-lg hover:bg-card"
          >
            <CardTitle className="text-foreground mb-1 text-sm font-semibold sm:text-base lg:text-lg">
              {card.title}
            </CardTitle>
            <CardDescription className="text-muted-foreground text-xs sm:text-xs md:text-sm">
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
        <p className="text-muted-foreground mb-2 text-sm font-medium">
          Post Frequency
        </p>
        <Slider defaultValue={[95]} max={100} min={0} step={1} hoverPreview />
      </div>

      <div className="w-full">
        <p className="text-muted-foreground mb-2 text-sm font-medium">
          Reply Frequency
        </p>
        <Slider defaultValue={[80]} max={100} min={0} step={1} hoverPreview />
      </div>

      <div className="w-full">
        <p className="text-muted-foreground mb-2 text-sm font-medium">
          Interaction Level
        </p>
        <Slider defaultValue={[90]} max={100} min={0} step={1} hoverPreview />
      </div>
    </div>
  )
})

// Significantly optimized Content5 component with reduced animations
const Content5 = React.memo(() => {
  const [isVisible, containerRef] = useIntersectionObserver(0.1, true)

  // Simplified lead scanner state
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
  const [isComplete, setIsComplete] = useState(false)
  const [scanCount, setScanCount] = useState(0)

  // Generate fewer leads for better performance
  useEffect(() => {
    if (!isVisible) return

    const generateLeads = () => {
      const newLeads = []
      // Reduced from 12 to 8 leads for better performance
      for (let i = 0; i < 8; i++) {
        newLeads.push({
          id: i,
          x: 15 + Math.random() * 70, // 15-85% of container width
          y: 15 + Math.random() * 70, // 15-85% of container height
          isScanned: false,
          canBeScanned: Math.random() < 0.7, // Increased success rate to 70%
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

    if (leads.length > 0) {
      setScannerPosition({ x: leads[0].x, y: leads[0].y })
    }
  }, [leads])

  useEffect(() => {
    if (!isVisible || leads.length === 0 || isComplete) return

    const moveScanner = () => {
      const nextIndex = (currentLeadIndex + 1) % leads.length
      const targetLead = leads[nextIndex]

      setScannerPosition({ x: targetLead.x, y: targetLead.y })

      // Simplified scanning logic without pulsing animation
      setTimeout(() => {
        const newScanCount = scanCount + 1
        setScanCount(newScanCount)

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

        if (newScanCount >= leads.length) {
          setIsComplete(true)
        }
      }, 300) // Reduced delay for smoother experience

      setCurrentLeadIndex(nextIndex)
    }

    if (currentLeadIndex === 0 && scannerPosition.x === 0 && leads.length > 0) {
      setScannerPosition({ x: leads[0].x, y: leads[0].y })
    }

    // Increased interval from 2000ms to 3000ms for better performance
    const intervalId = setInterval(moveScanner, 3000)
    return () => clearInterval(intervalId)
  }, [
    isVisible,
    leads,
    currentLeadIndex,
    scannerPosition,
    scanCount,
    isComplete,
  ])

  // Auto reset with longer delay
  useEffect(() => {
    if (isComplete && isVisible) {
      const resetTimer = setTimeout(() => {
        resetScanning()
      }, 4000) // Increased from 3s to 4s

      return () => clearTimeout(resetTimer)
    }
  }, [isComplete, isVisible, resetScanning])

  return (
    <div
      className="flex h-full w-full items-center justify-center p-4"
      ref={containerRef}
    >
      {isVisible ? (
        <div className="from-background-secondary to-muted relative h-full w-full overflow-hidden rounded-xl bg-gradient-to-br">
          {/* Lead dots */}
          {leads.map((lead) => (
            <div
              key={lead.id}
              className={cn(
                "absolute h-3 w-3 rounded-full transition-colors duration-500",
                lead.isScanned
                  ? "bg-success shadow-[0_0_10px_rgba(74,222,128,0.6)]"
                  : lead.rejected
                    ? "bg-muted-less"
                    : "bg-muted-less"
              )}
              style={{
                left: `${lead.x}%`,
                top: `${lead.y}%`,
                transform: "translate(-50%, -50%)",
                willChange: "background-color",
              }}
            />
          ))}

          {/* Simplified scanner circle without heavy effects */}
          <div
            className="bg-primary absolute h-8 w-8 rounded-full transition-all duration-500 ease-out"
            style={{
              left: `${scannerPosition.x}%`,
              top: `${scannerPosition.y}%`,
              transform: "translate(-50%, -50%)",
              willChange: "left, top",
              boxShadow: "0 0 8px rgba(145, 83, 197, 0.3)",
            }}
          />
        </div>
      ) : (
        <Skeleton className="h-full w-full" />
      )}
    </div>
  )
})

// Clone analysis component with input and smooth animations
const Content7 = React.memo(() => {
  const [isVisible, containerRef] = useIntersectionObserver(0.15, true)
  const [inputValue, setInputValue] = useState("")
  const [state, setState] = useState<"input" | "loading" | "success">("input")
  const [isProcessing, setIsProcessing] = useState(false)

  const handleInputChange = React.useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setInputValue(e.target.value)
    },
    []
  )

  const handleAnalyze = React.useCallback(() => {
    if (!inputValue.trim() || isProcessing) return

    setIsProcessing(true)
    setState("loading")

    // Simulate analysis time
    setTimeout(() => {
      setState("success")
      setIsProcessing(false)
    }, 2500)
  }, [inputValue, isProcessing])

  const handleRedirect = React.useCallback(() => {
    window.location.href = "/accounts/sign-up"
  }, [])

  const handleReset = React.useCallback(() => {
    setState("input")
    setInputValue("")
    setIsProcessing(false)
  }, [])

  // Auto reset after success
  useEffect(() => {
    if (state === "success") {
      const timer = setTimeout(() => {
        handleReset()
      }, 15000)
      return () => clearTimeout(timer)
    }
  }, [state, handleReset])

  const LoadingSpinner = React.memo(() => (
    <div className="flex items-center justify-center">
      <div className="border-primary h-5 w-5 animate-spin rounded-full border-2 border-t-transparent" />
    </div>
  ))

  return (
    <div
      className="flex h-full w-full items-center justify-center p-4"
      ref={containerRef}
    >
      {isVisible ? (
        <div className="flex h-full w-full flex-col items-center justify-center space-y-4">
          {/* Input State */}
          {state === "input" && (
            <div className="animate-in fade-in-0 w-full space-y-3 duration-300">
              <div className="text-center">
                <p className="text-foreground mb-2 text-sm font-medium">
                  Enter social handle to analyze
                </p>
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={inputValue}
                  onChange={handleInputChange}
                  placeholder="elonmusk"
                  className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-primary w-full rounded-lg border px-3 py-2 text-sm transition-colors focus:ring-1 focus:outline-none"
                  onKeyDown={(e) => e.key === "Enter" && handleAnalyze()}
                />
              </div>
              <button
                onClick={handleAnalyze}
                disabled={!inputValue.trim()}
                className="bg-primary hover:bg-primary/90 w-full cursor-pointer rounded-lg px-4 py-2 text-sm font-medium text-white transition-all disabled:cursor-not-allowed disabled:opacity-50"
              >
                Analyze Style
              </button>
            </div>
          )}

          {/* Loading State */}
          {state === "loading" && (
            <div className="animate-in fade-in-0 flex flex-col items-center space-y-4 duration-300">
              <LoadingSpinner />
              <div className="text-center">
                <p className="text-foreground text-sm font-medium">
                  Analyzing style & knowledge...
                </p>
                <p className="text-muted-foreground mt-1 text-xs">
                  Scanning posts, tone, and expertise
                </p>
              </div>
            </div>
          )}

          {/* Success State */}
          {state === "success" && (
            <div className="animate-in fade-in-0 w-full space-y-3 duration-300">
              <div className="text-center">
                <div className="bg-primary mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full">
                  <svg
                    className="h-4 w-4 text-white"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </div>
                <p className="text-foreground mb-1 text-sm font-medium">
                  Analysis Complete!
                </p>
                <p className="text-muted-foreground text-xs">
                  Style profile ready for your agent
                </p>
              </div>
              <button
                onClick={handleRedirect}
                className="group/arrow bg-primary hover:bg-primary/90 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium text-white transition-all"
              >
                Create Agent
                <HoverArrow className="h-4 w-4 pl-1" overrideGroupName={true} />
              </button>
            </div>
          )}
        </div>
      ) : (
        <Skeleton className="h-full w-full" />
      )}
    </div>
  )
})

// Memoized SectionBento component with performance optimizations
export const SectionBento = React.memo(function SectionBento() {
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
        name: "Clone Anyone",
        description:
          "Enter any LinkedIn or X handle and we'll analyze their style, knowledge base, and persona to help build your agent.",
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

  // Increased threshold for better performance
  return (
    <LazySection threshold={0.25}>
      <div
        id="about"
        className="relative z-10 mx-auto w-full max-w-7xl scroll-mt-20 px-4 py-12 pt-0 sm:py-24 sm:pt-28 md:py-24 md:pt-24"
      >
        <div className="mb-8 px-0 text-left sm:px-6 sm:text-center">
          <p className="text-primary mb-2 pb-2 text-left font-medium sm:pb-0 sm:text-center">
            Everything Your Brand Needs
          </p>
          <h2 className="text-foreground pb-3 text-3xl font-bold tracking-tight sm:pb-2 sm:text-4xl">
            Custom Built Digital Twins
          </h2>
          <p className="text-muted-foreground mx-auto mt-3 mb-20 max-w-2xl text-lg">
            Launch agents that grow your brand hands free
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
