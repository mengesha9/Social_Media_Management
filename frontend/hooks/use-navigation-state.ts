"use client"

import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useTransition, useRef } from "react"

export function useNavigationState() {
  const [isPending, startTransition] = useTransition()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const isNavigatingRef = useRef(false)

  useEffect(() => {
    // Navigation has completed
    isNavigatingRef.current = false
  }, [pathname, searchParams])

  return {
    isPending: isPending || isNavigatingRef.current,
    startNavigation: (callback: () => void) => {
      isNavigatingRef.current = true
      startTransition(callback)
    }
  }
}