import { db, eq, userMetadataTable } from "@squib/db"
import { z } from "zod"

export const quietHoursConfigSchema = z.object({
  enabled: z.boolean(),
  start: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/),
  end: z.string().regex(/^([0-1][0-9]|2[0-3]):[0-5][0-9]$/),
  timezone: z.string(),
})

export type QuietHoursConfig = z.infer<typeof quietHoursConfigSchema>

export function getCurrentHourInTimezone(timezone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour: "numeric",
      hour12: false,
    })
    const parts = formatter.formatToParts(new Date())
    const hourPart = parts.find((p) => p.type === "hour")
    return hourPart ? parseInt(hourPart.value, 10) : 0
  } catch (error) {
    console.error(`Invalid timezone: ${timezone}`, error)
    return new Date().getHours()
  }
}

export function getCurrentMinuteInTimezone(timezone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      minute: "numeric",
    })
    const parts = formatter.formatToParts(new Date())
    const minutePart = parts.find((p) => p.type === "minute")
    return minutePart ? parseInt(minutePart.value, 10) : 0
  } catch (error) {
    console.error(`Invalid timezone: ${timezone}`, error)
    return new Date().getMinutes()
  }
}

export function isInQuietHours(config: QuietHoursConfig): boolean {
  if (!config.enabled) {
    return false
  }

  const currentHour = getCurrentHourInTimezone(config.timezone)
  const currentMinute = getCurrentMinuteInTimezone(config.timezone)
  const currentTimeMinutes = currentHour * 60 + currentMinute

  const [startHour, startMinute] = config.start.split(":").map(Number)
  const [endHour, endMinute] = config.end.split(":").map(Number)
  const startMinutes = startHour * 60 + startMinute
  const endMinutes = endHour * 60 + endMinute

  if (startMinutes > endMinutes) {
    return currentTimeMinutes >= startMinutes || currentTimeMinutes < endMinutes
  }

  return currentTimeMinutes >= startMinutes && currentTimeMinutes < endMinutes
}

export function getNextQuietHoursStart(config: QuietHoursConfig): Date {
  const now = new Date()
  const [startHour, startMinute] = config.start.split(":").map(Number)

  const nextStart = new Date(now.toLocaleString("en-US", { timeZone: config.timezone }))
  nextStart.setHours(startHour, startMinute, 0, 0)

  if (nextStart <= now) {
    nextStart.setDate(nextStart.getDate() + 1)
  }

  return nextStart
}

export function getNextQuietHoursEnd(config: QuietHoursConfig): Date {
  const now = new Date()
  const [endHour, endMinute] = config.end.split(":").map(Number)

  const nextEnd = new Date(now.toLocaleString("en-US", { timeZone: config.timezone }))
  nextEnd.setHours(endHour, endMinute, 0, 0)

  const [startHour] = config.start.split(":").map(Number)
  if (endHour < startHour) {
    const currentHour = getCurrentHourInTimezone(config.timezone)
    if (currentHour >= endHour) {
      nextEnd.setDate(nextEnd.getDate() + 1)
    }
  } else {
    if (nextEnd <= now) {
      nextEnd.setDate(nextEnd.getDate() + 1)
    }
  }

  return nextEnd
}

export async function getUsersInQuietHours(): Promise<string[]> {
  const users = await db.query.userMetadataTable.findMany({
    where: eq(userMetadataTable.quietHoursEnabled, true),
    columns: {
      userId: true,
      timezone: true,
      quietHoursStart: true,
      quietHoursEnd: true,
    },
  })

  return users
    .filter((user) => {
      const config: QuietHoursConfig = {
        enabled: true,
        start: user.quietHoursStart,
        end: user.quietHoursEnd,
        timezone: user.timezone,
      }
      return isInQuietHours(config)
    })
    .map((user) => user.userId)
}
