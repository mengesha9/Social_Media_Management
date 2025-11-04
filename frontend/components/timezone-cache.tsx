"use client"

import { useEffect } from "react"
export function TimezoneCache({ timezone }: { timezone?: string | null }) {
  useEffect(() => {
    if (timezone) {
      localStorage.setItem("user_timezone", timezone)
    }
  }, [timezone])

  return null
}
