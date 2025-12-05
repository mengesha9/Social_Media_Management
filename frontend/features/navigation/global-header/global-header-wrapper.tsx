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
  const isAuthPage = pathname?.startsWith("/accounts/")

  const isResearchPage = pathname?.startsWith("/build-agent/")

  if (isAuthPage || isResearchPage) {
    return null
  }

  return (
    <header
      className={`fixed top-4 right-4 z-50 hidden items-center gap-2 transition-all duration-150 ease-out md:flex ${
        isVisible
          ? "translate-y-0 scale-100 opacity-100"
          : "pointer-events-none -translate-y-3 scale-95 opacity-0"
      }`}
    >
      {children}
    </header>
  )
}
