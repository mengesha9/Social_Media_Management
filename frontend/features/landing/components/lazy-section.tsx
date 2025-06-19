"use client"

import { useEffect, useRef, useState, memo } from "react"
import { cn } from "@/utils/ui/utils"

interface LazySectionProps {
  children: React.ReactNode
  className?: string
  threshold?: number
  rootMargin?: string
}

// Memoize the LazySection component to prevent unnecessary re-renders
export const LazySection = memo(function LazySection({
  children,
  className,
  threshold = 0.1,
  rootMargin = "100px",
}: LazySectionProps) {
  const [isVisible, setIsVisible] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)

  useEffect(() => {
    // Skip if already visible
    if (isVisible) return;
    
    // Create observer only once
    if (!observerRef.current) {
      observerRef.current = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            setIsVisible(true)
            // Immediately disconnect after becoming visible
            observerRef.current?.disconnect()
            observerRef.current = null
          }
        },
        {
          threshold,
          rootMargin,
        }
      )
    }

    // Observe the current element
    const currentRef = ref.current
    if (currentRef) {
      observerRef.current.observe(currentRef)
    }

    return () => {
      // Only disconnect if observer exists
      if (observerRef.current) {
        observerRef.current.disconnect()
        observerRef.current = null
      }
    }
  }, [isVisible, threshold, rootMargin])

  return (
    <div ref={ref} className={cn("min-h-[1px]", className)}>
      {isVisible && children}
    </div>
  )
})
