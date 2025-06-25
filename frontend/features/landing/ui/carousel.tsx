"use client"

import * as React from "react"
import { useEffect, useState, useRef } from "react"
import { motion, PanInfo, useMotionValue, useTransform } from "motion/react"

import {
  BellIcon,
  CalendarIcon,
  DocumentTextIcon,
  GlobeAltIcon,
  SparklesIcon,
} from "@heroicons/react/24/outline"

export interface CarouselItem {
  title: string
  description: string
  id: number
  icon: React.ReactNode
}

export interface CarouselProps {
  items?: CarouselItem[]
  baseWidth?: number
  baseHeight?: number
  autoplay?: boolean
  autoplayDelay?: number
  fastAutoplayDelay?: number
  pauseOnHover?: boolean
  loop?: boolean
  round?: boolean
  isCardHovered?: boolean
}

const DEFAULT_ITEMS: CarouselItem[] = [
  {
    title: "Social Media Manager",
    description: "",
    id: 1,
    icon: <BellIcon className="h-4 w-4 text-white" />,
  },
  {
    title: "SaaS CMO",
    description: "",
    id: 2,
    icon: <CalendarIcon className="h-4 w-4 text-white" />,
  },
  {
    title: "Technical CEO",
    description: "",
    id: 3,
    icon: <DocumentTextIcon className="h-4 w-4 text-white" />,
  },
  {
    title: "Founder",
    description: "",
    id: 4,
    icon: <GlobeAltIcon className="h-4 w-4 text-white" />,
  },
  {
    title: "Sales Manager",
    description: "",
    id: 5,
    icon: <SparklesIcon className="h-4 w-4 text-white" />,
  },
]

const DRAG_BUFFER = 0
const VELOCITY_THRESHOLD = 500
const GAP = 16
const SPRING_OPTIONS = { type: "spring", stiffness: 300, damping: 30 }

export default function Carousel({
  items = DEFAULT_ITEMS,
  baseWidth = 300,
  baseHeight = 300,
  autoplay = false,
  autoplayDelay = 3000,
  fastAutoplayDelay = 500,
  pauseOnHover = false,
  loop = false,
  round = false,
  isCardHovered = false,
}: CarouselProps): React.ReactNode {
  const containerPadding = 16
  const itemWidth = baseWidth - containerPadding * 2
  const itemHeight = baseHeight - containerPadding * 2
  const trackItemOffset = itemWidth + GAP

  const carouselItems = loop ? [...items, items[0]] : items
  const [currentIndex, setCurrentIndex] = useState<number>(0)
  const x = useMotionValue(0)
  const [isHovered, setIsHovered] = useState<boolean>(false)
  const [isResetting, setIsResetting] = useState<boolean>(false)

  // Add refs for improved performance
  const containerRef = useRef<HTMLDivElement>(null)
  const autoplayTimerRef = useRef<NodeJS.Timeout | null>(null)
  const resetTimerRef = useRef<NodeJS.Timeout | null>(null)

  // Memoize hover event handlers
  const handleMouseEnter = React.useCallback(() => setIsHovered(true), [])
  const handleMouseLeave = React.useCallback(() => setIsHovered(false), [])

  useEffect(() => {
    if (pauseOnHover && containerRef.current) {
      const container = containerRef.current
      container.addEventListener("mouseenter", handleMouseEnter)
      container.addEventListener("mouseleave", handleMouseLeave)
      return () => {
        container.removeEventListener("mouseenter", handleMouseEnter)
        container.removeEventListener("mouseleave", handleMouseLeave)
      }
    }
  }, [pauseOnHover, handleMouseEnter, handleMouseLeave])

  // Optimize autoplay effect with cleanup
  useEffect(() => {
    // Clear any existing timer
    if (autoplayTimerRef.current) {
      clearInterval(autoplayTimerRef.current)
      autoplayTimerRef.current = null
    }

    if (autoplay && (!pauseOnHover || !isHovered)) {
      const currentDelay = isCardHovered ? fastAutoplayDelay : autoplayDelay

      autoplayTimerRef.current = setInterval(() => {
        setCurrentIndex((prev) => {
          if (prev === items.length - 1 && loop) {
            return prev + 1 // Animate to clone.
          }
          if (prev === carouselItems.length - 1) {
            return loop ? 0 : prev
          }
          return prev + 1
        })
      }, currentDelay)
    }

    return () => {
      if (autoplayTimerRef.current) {
        clearInterval(autoplayTimerRef.current)
        autoplayTimerRef.current = null
      }
    }
  }, [
    autoplay,
    autoplayDelay,
    fastAutoplayDelay,
    isHovered,
    isCardHovered,
    loop,
    items.length,
    carouselItems.length,
    pauseOnHover,
  ])

  const effectiveTransition = isResetting ? { duration: 0 } : SPRING_OPTIONS

  const handleAnimationComplete = React.useCallback(() => {
    if (loop && currentIndex === carouselItems.length - 1) {
      setIsResetting(true)
      x.set(0)
      setCurrentIndex(0)

      // Clean up any existing timer
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current)
      }

      resetTimerRef.current = setTimeout(() => {
        setIsResetting(false)
        resetTimerRef.current = null
      }, 50)
    }
  }, [loop, currentIndex, carouselItems.length, x])

  const handleDragEnd = React.useCallback(
    (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo): void => {
      const offset = info.offset.x
      const velocity = info.velocity.x
      if (offset < -DRAG_BUFFER || velocity < -VELOCITY_THRESHOLD) {
        if (loop && currentIndex === items.length - 1) {
          setCurrentIndex(currentIndex + 1)
        } else {
          setCurrentIndex((prev) =>
            Math.min(prev + 1, carouselItems.length - 1)
          )
        }
      } else if (offset > DRAG_BUFFER || velocity > VELOCITY_THRESHOLD) {
        if (loop && currentIndex === 0) {
          setCurrentIndex(items.length - 1)
        } else {
          setCurrentIndex((prev) => Math.max(prev - 1, 0))
        }
      }
    },
    [loop, currentIndex, items.length, carouselItems.length]
  )

  // Memoize drag constraints
  const dragProps = React.useMemo(
    () =>
      loop
        ? {}
        : {
            dragConstraints: {
              left: -trackItemOffset * (carouselItems.length - 1),
              right: 0,
            },
          },
    [loop, trackItemOffset, carouselItems.length]
  )

  // Cleanup timers when component unmounts
  useEffect(() => {
    return () => {
      if (autoplayTimerRef.current) {
        clearInterval(autoplayTimerRef.current)
      }
      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current)
      }
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className={`relative overflow-hidden p-4 ${
        round ? "rounded-full border border-white" : "rounded-[24px]"
      } transition-opacity duration-300 ease-in-out`}
      style={{
        width: `${baseWidth}px`,
        ...(round && { height: `${baseWidth}px` }),
        ...(baseHeight && { height: `${baseHeight}px` }),
        opacity: isCardHovered ? 1 : 0.7,
      }}
    >
      <motion.div
        className="flex"
        drag="x"
        {...dragProps}
        style={{
          width: itemWidth,
          height: itemHeight,
          gap: `${GAP}px`,
          perspective: 1000,
          perspectiveOrigin: `${currentIndex * trackItemOffset + itemWidth / 2}px 50%`,
          x,
          // Add will-change to improve performance
          willChange: "transform",
        }}
        onDragEnd={handleDragEnd}
        animate={{ x: -(currentIndex * trackItemOffset) }}
        transition={effectiveTransition as any}
        onAnimationComplete={handleAnimationComplete}
      >
        {carouselItems.map((item, index) => {
          const range = [
            -(index + 1) * trackItemOffset,
            -index * trackItemOffset,
            -(index - 1) * trackItemOffset,
          ]
          const outputRange = [90, 0, -90]
          const rotateY = useTransform(x, range, outputRange, { clamp: false })
          return (
            <motion.div
              key={index}
              className={`relative flex shrink-0 flex-col ${
                round
                  ? "items-center justify-center border-0 bg-[#060606] text-center"
                  : "items-start justify-between rounded-[12px] border border-[#222] bg-[#222]"
              } cursor-grab overflow-hidden active:cursor-grabbing`}
              style={{
                width: itemWidth,
                height: round ? itemHeight : "100%",
                rotateY: rotateY,
                ...(round && { borderRadius: "50%" }),
              }}
              transition={effectiveTransition as any}
            >
              <div className={`${round ? "m-0 p-0" : "mb-0 p-5 pb-0"}`}>
                <span className="flex h-[28px] w-[28px] items-center justify-center rounded-full bg-[#060606]">
                  {item.icon}
                </span>
              </div>
              <div className="p-5 pt-2">
                <div className="text-md mb-1 font-black text-white">
                  {item.title}
                </div>
                <p className="text-sm text-white">{item.description}</p>
              </div>
            </motion.div>
          )
        })}
      </motion.div>
    </div>
  )
}
