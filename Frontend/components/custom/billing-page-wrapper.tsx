"use client"

import { BillingPage, FlowgladProvider } from "@flowglad/nextjs"
import { useEffect, useState } from "react"

export default function BillingPageWrapper() {
  const [themeMode, setThemeMode] = useState<"light" | "dark">("light")
  
  useEffect(() => {
    // Check if user prefers dark mode
    const isDarkMode = window.matchMedia("(prefers-color-scheme: dark)").matches
    setThemeMode(isDarkMode ? "dark" : "light")
    
    // Listen for changes in color scheme preference
    const mediaQuery = window.matchMedia("(prefers-color-scheme: dark)")
    const handleChange = (e: MediaQueryListEvent) => {
      setThemeMode(e.matches ? "dark" : "light")
    }
    
    mediaQuery.addEventListener("change", handleChange)
    return () => mediaQuery.removeEventListener("change", handleChange)
  }, [])
    
  return (
    <FlowgladProvider loadBilling={true} theme={{ mode: themeMode }}>
      <BillingPage />
      {/* <StripeCheckout /> */}
    </FlowgladProvider>
  )
} 