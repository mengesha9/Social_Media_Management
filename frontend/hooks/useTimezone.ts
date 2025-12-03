"use client"

import { useEffect, useState } from "react"

const TIMEZONE_STORAGE_KEY = "user_timezone"

/**
 * Hook to get the user's timezone with localStorage caching
 *
 * Priority:
 * 1. localStorage (synchronous, immediately available)
 * 2. userTimezone prop (from user metadata)
 * 3. Browser default (Intl.DateTimeFormat().resolvedOptions().timeZone)
 *
 * @param userTimezone - Optional timezone from user metadata/context
 * @returns The user's timezone string (e.g., "Asia/Kolkata")
 */
export function useTimezone(userTimezone?: string | null): string {
  const [timezone, setTimezone] = useState<string>(() => {
    // Try to get from localStorage first (synchronous)
    if (typeof window !== "undefined") {
      const cached = localStorage.getItem(TIMEZONE_STORAGE_KEY)
      if (cached) {
        return cached
      }
    }

    // Fallback to browser timezone
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {
      return "UTC"
    }
  })

  // Update localStorage when userTimezone changes
  useEffect(() => {
    if (userTimezone && userTimezone !== timezone) {
      setTimezone(userTimezone)
      if (typeof window !== "undefined") {
        localStorage.setItem(TIMEZONE_STORAGE_KEY, userTimezone)
      }
    }
  }, [userTimezone, timezone])

  return timezone
}

/**
 * Helper to format a date in the user's timezone
 *
 * @param date - Date to format
 * @param timezone - User's timezone
 * @param options - Intl.DateTimeFormat options
 * @returns Formatted date string
 */
export function formatInTimezone(
  date: Date,
  timezone: string,
  options?: Intl.DateTimeFormatOptions,
): string {
  const defaultOptions: Intl.DateTimeFormatOptions = {
    month: "2-digit",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...options,
  }

  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      ...defaultOptions,
    }).format(date)
  } catch (error) {
    console.error("Invalid timezone:", timezone, error)
    // Fallback to UTC
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      ...defaultOptions,
    }).format(date)
  }
}
