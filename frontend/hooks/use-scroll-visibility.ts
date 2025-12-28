"use client"

import { useEffect, useRef, useState } from "react"

interface UseScrollVisibilityOptions {
  threshold?: number
  debounceMs?: number
}

export function useScrollVisibility(options: UseScrollVisibilityOptions = {}) {
  const { threshold = 30, debounceMs = 0 } = options
  const [isVisible, setIsVisible] = useState(true)
  // const [lastScrollY, setLastScrollY] = useState(0)
  const lastScrollYRef = useRef(0)

  useEffect(() => {
    let timeoutId: NodeJS.Timeout

    const updateVisibility = () => {
      const currentScrollY = window.scrollY
      const scrollDelta = currentScrollY - lastScrollYRef.current

      // Show when scrolling up or at the very top
      if (scrollDelta < 0 || currentScrollY < threshold) {
        setIsVisible(true)
      }
      // Hide immediately when scrolling down even slightly past threshold
      else if (scrollDelta > 1 && currentScrollY > threshold) {
        setIsVisible(false)
      }

      // setLastScrollY(currentScrollY)
      lastScrollYRef.current = currentScrollY
    }

    const handleScroll = () => {
      if (debounceMs > 0) {
        clearTimeout(timeoutId)

        timeoutId = setTimeout(() => {
          updateVisibility()
        }, debounceMs)
      } else {
        updateVisibility()
      }
    }

    // Initial check
    updateVisibility()

    window.addEventListener("scroll", handleScroll, { passive: true })

    return () => {
      window.removeEventListener("scroll", handleScroll)
      clearTimeout(timeoutId)
    }
  }, [threshold, debounceMs])

  return isVisible
}
