"use client"

import { motion } from "motion/react"
import { RefObject, useEffect, useId, useState, useRef, useMemo } from "react"

import { cn } from "@/utils/ui/utils"

export interface AnimatedBeamProps {
  className?: string
  containerRef: RefObject<HTMLElement | null> // Container ref
  fromRef: RefObject<HTMLElement | null>
  toRef: RefObject<HTMLElement | null>
  curvature?: number
  reverse?: boolean
  pathColor?: string
  pathWidth?: number
  pathOpacity?: number
  gradientStartColor?: string
  gradientStopColor?: string
  delay?: number
  duration?: number
  repeatDelay?: number
  startXOffset?: number
  startYOffset?: number
  endXOffset?: number
  endYOffset?: number
}

export const AnimatedBeam: React.FC<AnimatedBeamProps> = ({
  className,
  containerRef,
  fromRef,
  toRef,
  curvature = 0,
  reverse = false, // Include the reverse prop
  duration = Math.random() * 3 + 4,
  delay = 0,
  repeatDelay = 0,
  pathColor = "gray",
  pathWidth = 2,
  pathOpacity = 0.2,
  gradientStartColor = "#ffaa40",
  gradientStopColor = "#9c40ff",
  startXOffset = 0,
  startYOffset = 0,
  endXOffset = 0,
  endYOffset = 0,
}) => {
  const id = useId()
  const [pathD, setPathD] = useState("")
  const [svgDimensions, setSvgDimensions] = useState({ width: 0, height: 0 })
  const resizeTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Store the previous dimensions to avoid unnecessary recalculations
  const prevDimensionsRef = useRef({ width: 0, height: 0 })
  const skipUpdateRef = useRef(false)

  // Calculate the gradient coordinates based on the reverse prop
  const gradientCoordinates = useMemo(() => reverse
    ? {
        x1: ["0%", "0%"],
        y1: ["90%", "-10%"],
        x2: ["0%", "0%"],
        y2: ["100%", "0%"],
      }
    : {
        x1: ["0%", "0%"],
        y1: ["10%", "110%"],
        x2: ["0%", "0%"],
        y2: ["0%", "100%"],
      }, [reverse]);

  useEffect(() => {
    const updatePath = () => {
      if (containerRef.current && fromRef.current && toRef.current) {
        const containerRect = containerRef.current.getBoundingClientRect()
        
        // Skip updates if container dimensions haven't changed significantly
        if (Math.abs(containerRect.width - prevDimensionsRef.current.width) < 5 &&
            Math.abs(containerRect.height - prevDimensionsRef.current.height) < 5) {
          skipUpdateRef.current = true;
          return;
        }
        
        // Store new dimensions
        prevDimensionsRef.current = {
          width: containerRect.width,
          height: containerRect.height
        };
        
        const rectA = fromRef.current.getBoundingClientRect()
        const rectB = toRef.current.getBoundingClientRect()

        // Optimize by using cached dimensions when possible
        const svgWidth = containerRect.width
        const svgHeight = containerRect.height
        
        // Only update dimensions if they've changed significantly
        if (Math.abs(svgWidth - svgDimensions.width) > 5 || 
            Math.abs(svgHeight - svgDimensions.height) > 5) {
          setSvgDimensions({ width: svgWidth, height: svgHeight })
        }

        const startX =
          rectA.left - containerRect.left + rectA.width / 2 + startXOffset
        const startY =
          rectA.top - containerRect.top + rectA.height / 2 + startYOffset
        const endX =
          rectB.left - containerRect.left + rectB.width / 2 + endXOffset
        const endY =
          rectB.top - containerRect.top + rectB.height / 2 + endYOffset

        const controlX = startX - curvature
        const d = `M ${startX},${startY} Q ${controlX},${
          (startY + endY) / 2
        } ${endX},${endY}`
        
        setPathD(d)
      }
    }

    // Debounced resize handler to limit calculations during resize
    const debouncedUpdatePath = () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current)
      }
      resizeTimeoutRef.current = setTimeout(() => {
        if (!skipUpdateRef.current) {
          updatePath()
        }
        skipUpdateRef.current = false;
      }, 100) // 100ms debounce
    }

    // Initialize ResizeObserver with debounced callback
    const resizeObserver = new ResizeObserver(() => {
      debouncedUpdatePath()
    })

    // Observe the container element
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    // Call the updatePath initially to set the initial path
    updatePath()

    // Clean up the observer and timeout on component unmount
    return () => {
      resizeObserver.disconnect()
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current)
      }
    }
  }, [
    containerRef,
    fromRef,
    toRef,
    curvature,
    startXOffset,
    startYOffset,
    endXOffset,
    endYOffset,
    svgDimensions.width,
    svgDimensions.height,
  ])

  // Use a memoized SVG to prevent unnecessary re-renders
  return useMemo(() => (
    <svg
      fill="none"
      width={svgDimensions.width}
      height={svgDimensions.height}
      xmlns="http://www.w3.org/2000/svg"
      className={cn(
        "pointer-events-none absolute top-0 left-0 transform-gpu stroke-2",
        className
      )}
      viewBox={`0 0 ${svgDimensions.width} ${svgDimensions.height}`}
      style={{ willChange: 'transform' }}
    >
      <path
        d={pathD}
        stroke={pathColor}
        strokeWidth={pathWidth}
        strokeOpacity={pathOpacity}
        strokeLinecap="round"
      />
      <path
        d={pathD}
        strokeWidth={pathWidth}
        stroke={`url(#${id})`}
        strokeOpacity="1"
        strokeLinecap="round"
      />
      <defs>
        <motion.linearGradient
          className="transform-gpu"
          id={id}
          gradientUnits={"userSpaceOnUse"}
          initial={{
            x1: "0%",
            x2: "0%",
            y1: "0%",
            y2: "0%",
          }}
          animate={{
            x1: gradientCoordinates.x1,
            x2: gradientCoordinates.x2,
            y1: gradientCoordinates.y1,
            y2: gradientCoordinates.y2,
          }}
          transition={{
            delay,
            duration,
            ease: [0.16, 1, 0.3, 1], // https://easings.net/#easeOutExpo
            repeat: Infinity,
            repeatDelay,
          }}
        >
          <stop stopColor={gradientStartColor} stopOpacity="0"></stop>
          <stop stopColor={gradientStartColor}></stop>
          <stop offset="32.5%" stopColor={gradientStopColor}></stop>
          <stop
            offset="100%"
            stopColor={gradientStopColor}
            stopOpacity="0"
          ></stop>
        </motion.linearGradient>
      </defs>
    </svg>
  ), [
    svgDimensions, 
    pathD, 
    pathColor, 
    pathWidth, 
    pathOpacity, 
    className,
    id,
    gradientCoordinates,
    delay,
    duration,
    repeatDelay,
    gradientStartColor,
    gradientStopColor
  ])
}
