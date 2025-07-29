"use client"

import { useEffect } from "react"

export function MotionProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Ensure animations only start after hydration
    const timer = requestAnimationFrame(() => {
      document.body.classList.add("motion-ready")
    })

    return () => {
      cancelAnimationFrame(timer)
      document.body.classList.remove("motion-ready")
    }
  }, [])

  return <>{children}</>
}