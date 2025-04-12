"use client"

import React, { useState, useRef, forwardRef, useEffect } from "react"
import {
  BellIcon,
  CalendarIcon,
  DocumentTextIcon as FileTextIcon,
  GlobeAltIcon as GlobeIcon,
  ArrowRightOnRectangleIcon as InputIcon,
  SparklesIcon as MagicWandIcon,
  LockClosedIcon,
  AdjustmentsHorizontalIcon as MixerHorizontalIcon,
  Cog6ToothIcon as GearIcon,
  UserIcon,
  ChatBubbleLeftRightIcon as Bot,
} from "@heroicons/react/24/outline"

import { BentoCard, BentoGrid } from "@/features/landing/components/bento-grid"
import MetaBalls from "@/features/landing/components/meta-balls"
// import TiltedCard from "@/features/landing/ui/tilted-card"
import Carousel from "@/features/landing/ui/carousel"
// import GlassIcons from "@/features/landing/ui/glassicon"
import { AnimatedBeam } from "@/features/landing/ui/animated-beam"
import { AnimatedList } from "@/features/landing/ui/animated-list"
import { LazySection } from "./components/lazy-section"
import { cn } from "@/utils/ui/utils"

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

const Content0 = () => {
  return (
    <div className="flex h-full w-full items-center justify-center overflow-hidden p-4">
      <div className="flex flex-col items-center justify-center gap-2">
        <div className="flex flex-row items-center justify-center gap-2">
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">agent</span>
            </span>
          </kbd>
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">agent</span>
            </span>
          </kbd>
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">agent</span>
            </span>
          </kbd>
        </div>
        <div className="flex flex-row items-center justify-center gap-2">
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">agent</span>
            </span>
          </kbd>
          <kbd className="transform-gpu cursor-pointer rounded-[16px] border border-neutral-500/50 bg-neutral-300 shadow-[-10px_0px_15px_rgba(255,255,255,1),3px_10px_12.5px_rgba(0,0,0,0.1)] outline-hidden transition-all duration-150 active:shadow-none dark:border-neutral-700 dark:bg-neutral-900 dark:shadow-[-10px_0px_15px_rgba(0,0,0,0.3),3px_10px_12.5px_rgba(255,255,255,0.05)]">
            <span className="z-10 block size-full -translate-y-1 transform-gpu rounded-[15px] bg-neutral-100 px-3 py-1 text-neutral-500 shadow-[inset_0px_2px_4px_rgba(255,255,255,0.8)] transition-all duration-150 active:translate-y-0 active:shadow-transparent dark:bg-neutral-800 dark:text-neutral-300 dark:shadow-[inset_0px_2px_4px_rgba(255,255,255,0.05)]">
              <span className="block text-end">
                <div className="flex h-[24px] w-[24px] items-center justify-center">
                  <Bot className="h-4 w-4" />
                </div>
              </span>
              <span className="text-xs font-medium text-nowrap">
                Squib Agents
              </span>
            </span>
          </kbd>
        </div>
      </div>
    </div>
  )
}

const Content1 = () => {
  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const div1Ref = useRef<HTMLDivElement>(null)
  const div2Ref = useRef<HTMLDivElement>(null)
  const div3Ref = useRef<HTMLDivElement>(null)
  const div4Ref = useRef<HTMLDivElement>(null)
  const div5Ref = useRef<HTMLDivElement>(null)
  const div6Ref = useRef<HTMLDivElement>(null)
  const div7Ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!containerRef.current) return;
    
    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    
    observerRef.current.observe(containerRef.current);
    
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden p-4"
      ref={containerRef}
    >
      <div className="flex size-full max-w-lg flex-col items-center justify-between gap-5">
        <div className="flex justify-center">
          <Circle ref={div7Ref}>
            <Icons.user />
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
          <Circle ref={div1Ref}>
            <Icons.user />
          </Circle>
          <Circle ref={div2Ref}>
            <Icons.user />
          </Circle>
          <Circle ref={div3Ref}>
            <Icons.user />
          </Circle>
          <Circle ref={div4Ref}>
            <Icons.user />
          </Circle>
          <Circle ref={div5Ref}>
            <Icons.user />
          </Circle>
        </div>
      </div>
      {isVisible && (
        <>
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
            curvature={10}
            duration={2}
            delay={0.4}
            repeatDelay={0}
          />
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div3Ref}
            toRef={div6Ref}
            reverse={true}
            curvature={0}
            duration={2}
            delay={0.8}
            repeatDelay={0}
          />
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div4Ref}
            toRef={div6Ref}
            reverse={true}
            curvature={-10}
            duration={2}
            delay={1.2}
            repeatDelay={0}
          />
          <AnimatedBeam
            containerRef={containerRef}
            fromRef={div5Ref}
            toRef={div6Ref}
            reverse={true}
            curvature={-20}
            duration={2}
            delay={1.6}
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
        </>
      )}
    </div>
  )
}

const Content2 = () => {
  interface Item {
    name: string
    description: string
    location: string
    industry: string
    buyingIntent: string
    profilePic: string
    time: string
  }

  let notifications = [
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
      location: "Miami",
      industry: "SaaS",
      buyingIntent: "High",
      profilePic: "/branding/internal/landing/squib_cpu2.png",
      time: "10m ago",
    },
    {
      name: "Phoebe Rose",
      description: "Account Executive",
      location: "New York City",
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
  ]

  // Limit the number of copies to 20 instead of 200 (80 notifications instead of 800)
  notifications = Array.from({ length: 20 }, () => notifications).flat()

  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    if (!containerRef.current) return;
    
    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    
    observerRef.current.observe(containerRef.current);
    
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);

  const Notification = ({
    name,
    description,
    location,
    industry,
    buyingIntent,
    profilePic,
    time,
  }: Item) => {
    const [isItemVisible, setIsItemVisible] = useState(false)
    const notificationRef = useRef<HTMLElement>(null)

    useEffect(() => {
      const observer = new IntersectionObserver(
        ([entry]) => {
          setIsItemVisible(entry.isIntersecting)
        },
        { threshold: 0.1 }
      )

      if (notificationRef.current) {
        observer.observe(notificationRef.current)
      }

      return () => {
        if (notificationRef.current) {
          observer.unobserve(notificationRef.current)
        }
      }
    }, [])

    if (!isItemVisible && notificationRef.current) {
      return (
        <figure
          ref={notificationRef as React.RefObject<HTMLElement>}
          className="min-h-[120px] w-full max-w-full sm:min-h-[180px] sm:w-8/9 sm:max-w-[400px]"
        />
      )
    }

    return (
      <figure
        ref={notificationRef as React.RefObject<HTMLElement>}
        className={cn(
          "relative mx-auto min-h-fit w-full max-w-full overflow-hidden rounded-xl p-2.5 sm:w-8/9 sm:max-w-[400px] sm:rounded-2xl sm:p-4",
          // animation styles
          "transition-all duration-200 ease-in-out hover:scale-[103%]",
          // light styles
          "border-1 border-neutral-200 bg-white [box-shadow:0_0_0_1px_rgba(0,0,0,.03),0_2px_4px_rgba(0,0,0,.05),0_12px_24px_rgba(0,0,0,.05)]",
          // dark styles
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
                onError={(e) => {
                  const target = e.target as HTMLImageElement
                  target.src = "/branding/internal/landing/squib_cpu2.png"
                }}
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
            <div className="mt-1 flex flex-col items-start justify-between text-xs sm:flex-row">
              <div className="mb-1 flex flex-col space-y-0.5 sm:mb-0 sm:space-y-1">
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <span className="max-w-[170px] truncate sm:max-w-full">
                    <span className="font-medium">Location:</span> {location}
                  </span>
                </div>
                <div className="flex items-center text-gray-600 dark:text-gray-400">
                  <span className="max-w-[170px] truncate sm:max-w-full">
                    <span className="font-medium">Industry:</span> {industry}
                  </span>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium",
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
      </figure>
    )
  }

  return (
    <div className="flex h-full w-full items-center justify-center p-2 sm:p-4" ref={containerRef}>
      <div className="relative flex h-full w-full flex-col overflow-hidden">
        {isVisible && (
          <AnimatedList className="px-1 sm:px-2" delay={2000}>
            {notifications.map((item, idx) => (
              <Notification {...item} key={idx} />
            ))}
          </AnimatedList>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 dark:from-black/50"></div>
      </div>
    </div>
  )
}

const Content5 = () => {
  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    if (!containerRef.current) return;
    
    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    
    observerRef.current.observe(containerRef.current);
    
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);

  return (
    <div 
      className="flex h-full w-full items-center justify-center p-4"
      ref={containerRef}
    >
      {isVisible && (
        <MetaBalls
          color="#999999"
          cursorBallColor="#999999"
          cursorBallSize={1}
          ballCount={25}
          animationSize={30}
          enableMouseInteraction={true}
          enableTransparency={true}
          hoverSmoothness={0.05}
          clumpFactor={1.35}
          speed={0.4}
        />
      )}
    </div>
  )
}

const Content7 = () => {
  const [isHovered, setIsHovered] = useState<boolean>(false)
  const [isVisible, setIsVisible] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    if (!containerRef.current) return;
    
    observerRef.current = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    
    observerRef.current.observe(containerRef.current);
    
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
    };
  }, []);

  return (
    <div
      className="flex h-full w-full items-center justify-center p-4"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      ref={containerRef}
    >
      {isVisible && (
        <Carousel
          baseWidth={175}
          baseHeight={200}
          autoplay={true}
          autoplayDelay={3000}
          fastAutoplayDelay={500}
          pauseOnHover={true}
          loop={true}
          round={false}
          isCardHovered={isHovered}
        />
      )}
    </div>
  )
}

const features = [
  {
    Icon: FileTextIcon,
    name: "Social Media Agents",
    description: "Description Card 0",
    href: "/",
    background: <img className="absolute -top-20 -right-20 opacity-60" />,
    className: "sm:col-span-1 md:col-span-1", // Small card
    customContent: <Content0 />,
  },
  {
    Icon: MagicWandIcon,
    name: "Lead Generation Agents",
    description: "Description Card 1",
    href: "/",
    background: <img className="absolute -top-20 -right-20 opacity-60" />,
    className: "sm:col-span-1 md:col-span-1 row-span-2", // Large card (2 rows)
    customContent: <Content1 />,
  },
  {
    Icon: MixerHorizontalIcon,
    name: "Enrichment Agents",
    description: "Description Card 2",
    href: "/",
    background: <img className="absolute -top-20 -right-20 opacity-60" />,
    className: "sm:col-span-1 md:col-span-1", // Small card
    customContent: <Content2 />,
  },
  {
    Icon: CalendarIcon,
    name: "Templates",
    description:
      "Select from pre-trained agent templates designed for specific industries or online personas. Tailor your posts based on a selection that fits your brand's style and goals.",
    href: "/",
    background: <img className="absolute -top-20 -right-20 opacity-60" />,
    className: "sm:col-span-1 md:col-span-1", // Small card
    customContent: <Content7 />,
  },
  {
    Icon: LockClosedIcon,
    name: "Audience Analysis",
    description:
      "We analyze your audience to find high buying intent leads, and then we send them to your sales team.",
    href: "/",
    background: <img className="absolute -top-20 -right-20 opacity-60" />,
    className: "sm:col-span-1 md:col-span-1", // Small card
    customContent: <Content5 />,
  },
]

export function SectionBento() {
  return (
    <LazySection threshold={0.05}>
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-12 sm:py-16 md:py-24">
        <div className="mb-8 text-center">
        <p className="text-[#9153C5] font-medium mb-2">Everything You Need for Your Brand, All in One Stack</p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-neutral-900 sm:text-4xl dark:text-neutral-100">
            Agents That Know, Grow, and Close
          </h2>
          <p className="mx-auto mt-3 mb-20 max-w-2xl text-lg text-neutral-500 dark:text-neutral-400">
            Launch agents that build your presence, capture your hottest leads, and convert them with enrichment that feels like magic.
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
}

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
