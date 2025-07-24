"use client"

import { useEffect, useState } from "react"

interface UseScrollVisibilityOptions {
  threshold?: number
  debounceMs?: number
}

export function useScrollVisibility(options: UseScrollVisibilityOptions = {}) {
  const { threshold = 30, debounceMs = 0 } = options
  const [isVisible, setIsVisible] = useState(true)
  const [lastScrollY, setLastScrollY] = useState(0)

  useEffect(() => {
    let timeoutId: NodeJS.Timeout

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

    const updateVisibility = () => {
      const currentScrollY = window.scrollY
      const scrollDelta = currentScrollY - lastScrollY
      
      // Show when scrolling up or at the very top
      if (scrollDelta < 0 || currentScrollY < threshold) {
        setIsVisible(true)
      } 
      // Hide immediately when scrolling down even slightly past threshold
      else if (scrollDelta > 1 && currentScrollY > threshold) {
        setIsVisible(false)
      }
      
      setLastScrollY(currentScrollY)
    }

    // Initial check
    handleScroll()

    window.addEventListener("scroll", handleScroll, { passive: true })

    return () => {
      window.removeEventListener("scroll", handleScroll)
      clearTimeout(timeoutId)
    }
  }, [lastScrollY, threshold, debounceMs])

  return isVisible
} 