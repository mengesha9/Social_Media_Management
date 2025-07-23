"use client"

import { usePathname } from "next/navigation"
import { ReactNode } from "react"

interface GlobalHeaderWrapperProps {
  children: ReactNode
}

export default function GlobalHeaderWrapper({ children }: GlobalHeaderWrapperProps) {
  const pathname = usePathname()
  
  // Don't render the global header on auth pages
  if (pathname?.startsWith("/accounts/")) {
    return null
  }
  
  return <>{children}</>
}