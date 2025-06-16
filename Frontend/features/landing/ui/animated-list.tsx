"use client"

import { cn } from "@/utils/ui/utils"
import { AnimatePresence, motion } from "motion/react"
import React, {
  ComponentPropsWithoutRef,
  useEffect,
  useMemo,
  useState,
  useRef,
} from "react"

// Memoize list item to prevent unnecessary re-renders
export const AnimatedListItem = React.memo(function AnimatedListItem({
  children,
}: {
  children: React.ReactNode
}) {
  const animations = {
    initial: { scale: 0, opacity: 0 },
    animate: { scale: 1, opacity: 1, originY: 0 },
    exit: { scale: 0, opacity: 0 },
    transition: { type: "spring" as const, stiffness: 350, damping: 40 },
  }

  return (
    <motion.div {...animations} layout className="mx-auto w-full">
      {children}
    </motion.div>
  )
})

export interface AnimatedListProps extends ComponentPropsWithoutRef<"div"> {
  children: React.ReactNode
  delay?: number
  loop?: boolean
}

export const AnimatedList = React.memo(
  ({
    children,
    className,
    delay = 1000,
    loop = false,
    ...props
  }: AnimatedListProps) => {
    const [index, setIndex] = useState(0)
    const childrenArray = useMemo(
      () => React.Children.toArray(children),
      [children]
    )

    // Use ref for timer to prevent memory leaks
    const timerRef = useRef<NodeJS.Timeout | null>(null)

    useEffect(() => {
      // Clear existing timer if it exists
      if (timerRef.current) {
        clearTimeout(timerRef.current)
      }

      // Create a new timer for the next item
      timerRef.current = setTimeout(() => {
        setIndex((prevIndex) => {
          const nextIndex = prevIndex + 1
          // If looping is enabled and we've reached the end, start over
          if (nextIndex >= childrenArray.length && loop) {
            return 0
          }
          return nextIndex < childrenArray.length ? nextIndex : prevIndex
        })
      }, delay)

      // Clean up timer on unmount or when index changes
      return () => {
        if (timerRef.current) {
          clearTimeout(timerRef.current)
          timerRef.current = null
        }
      }
    }, [index, delay, childrenArray.length, loop])

    // Memoize the items to show to prevent recalculation on every render
    const itemsToShow = useMemo(() => {
      return childrenArray.slice(0, index + 1).reverse()
    }, [index, childrenArray])

    return (
      <div
        className={cn(
          `flex w-full flex-col items-center gap-2 sm:gap-4`,
          className
        )}
        {...props}
      >
        <AnimatePresence>
          {itemsToShow.map((item) => (
            <AnimatedListItem key={(item as React.ReactElement).key}>
              {item}
            </AnimatedListItem>
          ))}
        </AnimatePresence>
      </div>
    )
  }
)

AnimatedList.displayName = "AnimatedList"
