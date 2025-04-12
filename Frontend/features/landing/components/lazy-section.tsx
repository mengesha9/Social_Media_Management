"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/utils/ui/utils"

interface LazySectionProps {
  children: React.ReactNode
  className?: string
  threshold?: number
}

export function LazySection({
  children,
  className,
  threshold = 0.1,
}: LazySectionProps) {
  const [isVisible, setIsVisible] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true)
          observer.disconnect()
        }
      },
      {
        threshold,
        rootMargin: "50px",
      }
    )

    if (ref.current) {
      observer.observe(ref.current)
    }

    return () => {
      observer.disconnect()
    }
  }, [threshold])

  return (
    <div ref={ref} className={cn("min-h-[1px]", className)}>
      {isVisible && children}
    </div>
  )
}
