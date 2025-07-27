"use client"

import { useEffect, useState } from "react"

export function useAnimationReady() {
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    // Wait for the page to be fully loaded and hydrated
    const timeout = setTimeout(() => {
      document.body.classList.add("motion-ready")
      setIsReady(true)
    }, 100)

    return () => {
      clearTimeout(timeout)
      document.body.classList.remove("motion-ready")
    }
  }, [])

  return isReady
}