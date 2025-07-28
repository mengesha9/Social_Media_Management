"use client"

import { useScrollVisibility } from "@/hooks/use-scroll-visibility"
import { usePathname } from "next/navigation"

interface GlobalHeaderWrapperProps {
  children: React.ReactNode
}

export default function GlobalHeaderWrapper({ children }: GlobalHeaderWrapperProps) {
  const isVisible = useScrollVisibility({ threshold: 30, debounceMs: 0 })
  const pathname = usePathname()
  
  // Hide on auth pages to prevent overlap with login/signup buttons
  const isAuthPage = pathname?.startsWith('/accounts/')
  
  const isResearchPage = pathname?.startsWith('/build-agent/')
  
  if (isAuthPage || isResearchPage) {
    return null
  }

  return (
    <header 
      className={`fixed top-4 right-4 z-50 hidden md:flex items-center gap-2 transition-all duration-150 ease-out ${
        isVisible 
          ? "translate-y-0 opacity-100 scale-100" 
          : "-translate-y-3 opacity-0 scale-95 pointer-events-none"
      }`}
    >
      {children}
    </header>
  )
} 