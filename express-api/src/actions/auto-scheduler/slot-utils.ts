import type { Slot } from "./types"

/**
 * Normalize weights to sum to 1.0
 */
export function normalizeWeights<T extends { weight: number }>(items: T[]): T[] {
  if (!items || items.length === 0) return []
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0)
  if (totalWeight === 0) return items
  return items
    .map((item) => ({ ...item, weight: item.weight / totalWeight }))
    .sort((a, b) => b.weight - a.weight)
}

/**
 * Get the next occurrence of a target day of week from a start date
 */
export function getUpcomingDate(startDate: Date, targetDay: number) {
  const date = new Date(startDate)
  const currentDay = date.getDay()
  let delta = (targetDay + 7 - currentDay) % 7
  // If target day is today or in the past this week, move to next week
  if (delta === 0 && date.getTime() > startDate.getTime()) {
    delta = 7
  }
  date.setDate(date.getDate() + delta)
  date.setHours(0, 0, 0, 0)
  return date
}

/**
 * Parse hour from "HH:MM" format string
 */
export function parseHour(value: string): number {
  const [hour] = value.split(":").map(Number)
  return isNaN(hour) ? 0 : hour
}

/**
 * Generate random integer in range [min, max] (inclusive)
 */
export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

/**
 * Shuffle array using Fisher-Yates algorithm
 */
export function shuffle<T>(array: T[]): T[] {
  const result = [...array]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * Normalize action type to slot type
 */
export function normalizeActionType(actionType: string): Slot["type"] {
  switch (actionType) {
    case "reply":
      return "reply"
    case "comment":
      return "comment"
    case "repost":
      return "repost"
    case "like":
    case "quote":
    case "upvote":
    case "downvote":
      return "engagement"
    default:
      return "original"
  }
}
