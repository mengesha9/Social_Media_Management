"use client"

import { useEffect, useRef } from "react"
import { refreshSession } from "@/app/actions/refresh-session"

export function useSessionRefresh() {
  const refreshTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined)
  
  useEffect(() => {
    // Check session every 30 minutes
    const checkSession = async () => {
      try {
        await refreshSession()
      } catch (error) {
        console.error("Failed to refresh session:", error)
      }
    }
    
    // Initial check after 30 minutes
    refreshTimeoutRef.current = setTimeout(() => {
      checkSession()
      // Then check every 30 minutes
      refreshTimeoutRef.current = setInterval(checkSession, 30 * 60 * 1000)
    }, 30 * 60 * 1000)
    
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current)
        clearInterval(refreshTimeoutRef.current)
      }
    }
  }, [])
}