import type { CadenceSnapshot } from "@squib/db"
import logger from "@squib/logger"
import { getUpcomingDate, normalizeWeights, parseHour, randomInt, shuffle } from "./slot-utils"
import type { SchedulingMode, Slot } from "./types"
import { DAY_MAP, MAX_POSTS_PER_WEEK_FOR_TESTING, MINUTES_BETWEEN_SLOTS } from "./types"

/**
 * Generate time slots for scheduling posts
 *
 * Key behavior: Ensures even distribution with max 1 post per calendar day
 * - Uses preferred days first, then fills other days if needed
 * - Prevents clustering multiple posts on the same day
 * - Distributes posts evenly across available days in the timeframe
 */
export function generateSlots(
  snapshot: CadenceSnapshot,
  durationWeeks: number,
  mode: SchedulingMode,
): Slot[] {
  const now = new Date()
  // Calculate total posts needed: avgPostsPerWeek * durationWeeks
  // Apply cap for testing: limit to MAX_POSTS_PER_WEEK_FOR_TESTING even if cadence is high
  // FALLBACK: If no historical data (avgPostsPerWeek is 0 or very low), use minimum defaults
  // This ensures a diverse calendar mix even with no cadence data
  const rawPostsPerWeek = snapshot.avgPostsPerWeek || 0
  const minPostsPerWeek = 3 // Minimum posts per week for diverse calendar
  const effectivePostsPerWeek = rawPostsPerWeek > 0 ? rawPostsPerWeek : minPostsPerWeek
  const cappedPostsPerWeek = Math.min(effectivePostsPerWeek, MAX_POSTS_PER_WEEK_FOR_TESTING)
  const basePosts = Math.round(cappedPostsPerWeek * durationWeeks)
  const totalOriginal = Math.max(1, basePosts)

  // Use typeDistribution to split engagement types
  const distribution = snapshot.typeDistribution || {
    original: 0.6,
    reply: 0.15,
    comment: 0.1,
    repost: 0.05,
    engagement: 0.1,
  }

  // Calculate engagement actions per week (replies + comments + likes/reposts)
  // Use historical averages if available, otherwise derive from typeDistribution
  const rawRepliesPerWeek = snapshot.avgRepliesPerWeek || 0
  const rawEngagementsPerWeek = snapshot.avgEngagementsPerWeek || 0

  // If historical data is missing (0), calculate engagement counts from typeDistribution
  // This ensures engagement actions are created even when there's no historical engagement data
  const hasHistoricalEngagementData = rawRepliesPerWeek > 0 || rawEngagementsPerWeek > 0

  // Apply same cap for testing consistency (needed for logging)
  const cappedRepliesPerWeek = Math.min(rawRepliesPerWeek, MAX_POSTS_PER_WEEK_FOR_TESTING)
  const cappedEngagementsPerWeek = Math.min(rawEngagementsPerWeek, MAX_POSTS_PER_WEEK_FOR_TESTING)

  let totalReplies: number
  let totalEngagements: number

  if (hasHistoricalEngagementData) {
    // Use historical averages when available
    totalReplies = Math.round(cappedRepliesPerWeek * durationWeeks)
    totalEngagements = Math.round(cappedEngagementsPerWeek * durationWeeks)
  } else {
    // Calculate engagement counts from typeDistribution as percentage of posts
    // If original is 60% and reply is 15%, then replies = posts * (0.15 / 0.6)
    const replyCommentTotal = distribution.reply + distribution.comment
    const repostEngagementTotal = distribution.repost + distribution.engagement

    if (distribution.original > 0 && replyCommentTotal > 0) {
      // Calculate replies/comments based on distribution ratio to original posts
      const replyCommentRatio = replyCommentTotal / distribution.original
      totalReplies = Math.round(totalOriginal * replyCommentRatio)
    } else {
      // Fallback: use default ratio if distribution is invalid
      totalReplies = Math.round(totalOriginal * 0.4) // 40% of posts as replies/comments
    }

    if (distribution.original > 0 && repostEngagementTotal > 0) {
      // Calculate reposts/engagements based on distribution ratio to original posts
      const repostEngagementRatio = repostEngagementTotal / distribution.original
      totalEngagements = Math.round(totalOriginal * repostEngagementRatio)
    } else {
      // Fallback: use default ratio if distribution is invalid
      totalEngagements = Math.round(totalOriginal * 0.2) // 20% of posts as reposts/engagements
    }
  }

  // Calculate type targets based on weekly averages and distribution
  // Avoid division by zero
  const replyCommentTotal = distribution.reply + distribution.comment
  const repostEngagementTotal = distribution.repost + distribution.engagement

  const typeTargets = {
    original: totalOriginal,
    // Split replies and comments from totalReplies using distribution
    reply:
      replyCommentTotal > 0
        ? Math.round(totalReplies * (distribution.reply / replyCommentTotal))
        : Math.round(totalReplies * 0.6), // Default 60% reply, 40% comment if no distribution
    comment:
      replyCommentTotal > 0
        ? Math.round(totalReplies * (distribution.comment / replyCommentTotal))
        : Math.round(totalReplies * 0.4),
    // Split repost and engagement from totalEngagements
    repost:
      repostEngagementTotal > 0
        ? Math.round(totalEngagements * (distribution.repost / repostEngagementTotal))
        : Math.round(totalEngagements * 0.3), // Default 30% repost, 70% engagement if no distribution
    engagement:
      repostEngagementTotal > 0
        ? Math.round(totalEngagements * (distribution.engagement / repostEngagementTotal))
        : Math.round(totalEngagements * 0.7),
  }

  // Ensure at least 1 original post if mode is engagement_max
  if (mode === "engagement_max") {
    typeTargets.original = Math.max(1, typeTargets.original)
    // Increase engagement actions in engagement_max mode
    typeTargets.reply = Math.round(typeTargets.reply * 1.5)
    typeTargets.comment = Math.round(typeTargets.comment * 1.5)
    typeTargets.engagement = Math.round(typeTargets.engagement * 1.5)
  }

  // FALLBACK: Ensure minimum counts for each action type to guarantee a diverse calendar
  // This ensures users always see a mix of posts, replies, comments, reposts, and likes
  // even when there's no historical data or very low cadence
  // Minimum: At least 1 of each engagement type per 4 weeks, or proportionally for shorter durations
  const minEngagementPerType = Math.max(1, Math.ceil(durationWeeks / 4))
  const minTotalActions = Math.max(5, durationWeeks * 2) // Minimum total actions: 2 per week

  // Calculate current total
  const currentTotal =
    typeTargets.original +
    typeTargets.reply +
    typeTargets.comment +
    typeTargets.repost +
    typeTargets.engagement

  // Always ensure minimum counts for engagement types (guarantees diversity)
  // This ensures at least some replies, comments, reposts, and likes appear
  typeTargets.reply = Math.max(minEngagementPerType, typeTargets.reply)
  typeTargets.comment = Math.max(minEngagementPerType, typeTargets.comment)
  typeTargets.repost = Math.max(minEngagementPerType, typeTargets.repost)
  typeTargets.engagement = Math.max(minEngagementPerType, typeTargets.engagement)

  // Ensure minimum total actions (scale up if needed)
  const newTotal =
    typeTargets.original +
    typeTargets.reply +
    typeTargets.comment +
    typeTargets.repost +
    typeTargets.engagement

  if (newTotal < minTotalActions) {
    // Scale up original posts to meet minimum total (engagement types already at minimum)
    const engagementTotal =
      typeTargets.reply + typeTargets.comment + typeTargets.repost + typeTargets.engagement
    typeTargets.original = Math.max(1, minTotalActions - engagementTotal)
  }

  const totalSlots =
    typeTargets.original +
    typeTargets.reply +
    typeTargets.comment +
    typeTargets.repost +
    typeTargets.engagement

  logger.info("Generating slots", {
    rawAvgPostsPerWeek: snapshot.avgPostsPerWeek,
    rawAvgRepliesPerWeek: snapshot.avgRepliesPerWeek,
    rawAvgEngagementsPerWeek: snapshot.avgEngagementsPerWeek,
    cappedPostsPerWeek,
    cappedRepliesPerWeek,
    cappedEngagementsPerWeek,
    durationWeeks,
    typeTargets,
    totalSlots,
    mode,
    distribution,
    capped: rawPostsPerWeek > MAX_POSTS_PER_WEEK_FOR_TESTING,
    hasHistoricalEngagementData,
    fallbackApplied: !hasHistoricalEngagementData,
    minEngagementPerType: Math.max(1, Math.ceil(durationWeeks / 4)),
  })

  if (totalSlots === 0) return []

  const slots: Slot[] = []
  const preferredDays = normalizeWeights(snapshot.preferredDays)
  const preferredHours = normalizeWeights(snapshot.preferredHourBlocks)
  const quietHours = snapshot.quietHours

  const dayWeights = preferredDays.length > 0 ? preferredDays : [{ day: "tuesday", weight: 1 }]
  const hourWeights =
    preferredHours.length > 0 ? preferredHours : [{ startHour: 9, endHour: 12, weight: 1 }]

  // Create type queue with mixed action types based on typeTargets
  const typeQueue: Slot["type"][] = []

  // Add each type to the queue based on targets
  for (let i = 0; i < typeTargets.original; i++) {
    typeQueue.push("original")
  }
  for (let i = 0; i < typeTargets.reply; i++) {
    typeQueue.push("reply")
  }
  for (let i = 0; i < typeTargets.comment; i++) {
    typeQueue.push("comment")
  }
  for (let i = 0; i < typeTargets.repost; i++) {
    typeQueue.push("repost")
  }
  for (let i = 0; i < typeTargets.engagement; i++) {
    typeQueue.push("engagement")
  }

  // Shuffle to distribute types evenly across the timeframe
  const shuffledQueue = shuffle(typeQueue)

  // Calculate end date: start + (weeks * 7 days - 1 day) to make end date inclusive
  // Example: 1 week from Dec 18 = Dec 18 + 6 days = Dec 24 (inclusive end date)
  // This ensures that when user selects "1 week", they get slots from start date to start date + 6 days (7 days total)
  const endDate = new Date(now.getTime() + (durationWeeks * 7 - 1) * 24 * 60 * 60 * 1000)

  logger.info("Slot generation date range", {
    startDate: now.toISOString(),
    endDate: endDate.toISOString(),
    durationWeeks,
    daysSpan: Math.round((endDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)) + 1, // +1 because end date is inclusive
    note: "End date is inclusive - slots can be created up to and including this date",
  })

  // Track which days already have slots to ensure even distribution across all weeks
  // This prevents clustering multiple posts on the same calendar day
  const usedDays = new Set<string>() // Format: "YYYY-MM-DD"

  let weekOffset = 0
  let slotsCreated = 0

  while (slotsCreated < totalSlots && weekOffset < durationWeeks) {
    const weekStart = new Date(now.getTime() + weekOffset * 7 * 24 * 60 * 60 * 1000)
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)
    const effectiveWeekEnd = weekEnd.getTime() > endDate.getTime() ? endDate : weekEnd

    // Calculate how many slots to create this week
    // Use combined rate: posts + replies + engagements per week
    // Calculate per-week rates from totals to ensure accurate distribution
    const repliesPerWeek = totalReplies / durationWeeks
    const engagementsPerWeek = totalEngagements / durationWeeks
    const totalSlotsPerWeek = Math.round(cappedPostsPerWeek + repliesPerWeek + engagementsPerWeek)
    const slotsThisWeek = Math.min(totalSlotsPerWeek, totalSlots - slotsCreated)

    // FIXED: Distribute slots evenly across available days with max 1 slot per day
    // Strategy: Use preferred days first, but if we need more slots than preferred days,
    // distribute across all 7 days of the week to avoid clustering
    const numPreferredDays = dayWeights.length
    const maxPostsPerDay = 1 // Limit to 1 post per day to ensure even distribution

    // Build list of candidate days for this week
    // Start with preferred days, then fill with other days if needed
    const candidateDays: Array<{
      dayIndex: number
      dayName: string
      isPreferred: boolean
      weight: number
    }> = []

    // Add preferred days first
    for (const dayPref of dayWeights) {
      const dayIndex = DAY_MAP[dayPref.day.toLowerCase()]
      if (dayIndex !== undefined) {
        candidateDays.push({
          dayIndex,
          dayName: dayPref.day,
          isPreferred: true,
          weight: dayPref.weight,
        })
      }
    }

    // If we need more days than preferred days, add all other days of the week
    if (slotsThisWeek > numPreferredDays) {
      const preferredDayIndices = new Set(candidateDays.map((d) => d.dayIndex))
      for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
        if (!preferredDayIndices.has(dayIdx)) {
          const dayName = Object.keys(DAY_MAP).find((k) => DAY_MAP[k] === dayIdx) || ""
          candidateDays.push({
            dayIndex: dayIdx,
            dayName,
            isPreferred: false,
            weight: 0.1, // Lower weight for non-preferred days
          })
        }
      }
    }

    // Sort by preference (preferred first, then by weight)
    candidateDays.sort((a, b) => {
      if (a.isPreferred !== b.isPreferred) return a.isPreferred ? -1 : 1
      return b.weight - a.weight
    })

    // Distribute slots across candidate days, max 1 per day
    let postIdx = 0
    let attempts = 0
    const maxAttempts = candidateDays.length * 2 // Allow multiple passes through candidate days

    while (slotsCreated < totalSlots && postIdx < slotsThisWeek && attempts < maxAttempts) {
      const candidateDay = candidateDays[attempts % candidateDays.length]
      attempts++

      const dayDate = getUpcomingDate(weekStart, candidateDay.dayIndex)

      // Skip if beyond end date (end date is inclusive, so use >= for next day)
      // Add 1 day to endDate for comparison to exclude dates after the inclusive end date
      const exclusiveEndDate = new Date(endDate.getTime() + 24 * 60 * 60 * 1000)
      if (
        dayDate.getTime() >= exclusiveEndDate.getTime() ||
        dayDate.getTime() > effectiveWeekEnd.getTime()
      ) {
        continue
      }

      // Check if this day already has a slot (format: "YYYY-MM-DD")
      const month = String(dayDate.getMonth() + 1).padStart(2, "0")
      const day = String(dayDate.getDate()).padStart(2, "0")
      const dayKey = `${dayDate.getFullYear()}-${month}-${day}`
      if (usedDays.has(dayKey)) {
        continue // Skip days that already have a post
      }

      // Pick ONE random hour block from preferred hours (weighted)
      // Try up to 5 times to find a valid hour that's not in quiet hours
      let slotDate: Date | null = null
      let hourAttempts = 0
      const maxHourAttempts = 5

      while (!slotDate && hourAttempts < maxHourAttempts) {
        hourAttempts++

        const totalHourWeight = hourWeights.reduce((sum, h) => sum + h.weight, 0)
        let randomHour = Math.random() * totalHourWeight
        let selectedHourBlock = hourWeights[0]

        for (const block of hourWeights) {
          randomHour -= block.weight
          if (randomHour <= 0) {
            selectedHourBlock = block
            break
          }
        }

        // Pick random hour within the selected block
        const baseHour = randomInt(
          selectedHourBlock.startHour,
          Math.min(selectedHourBlock.endHour - 1, 22),
        )
        const candidateDate = new Date(dayDate)
        candidateDate.setHours(baseHour, randomInt(0, 59), 0, 0)

        // Skip if in the past
        if (candidateDate.getTime() < now.getTime()) {
          continue
        }

        // Check if in quiet hours and skip if so
        if (quietHours) {
          const quietStart = parseHour(quietHours.start)
          const quietEnd = parseHour(quietHours.end)
          const hour = candidateDate.getHours()
          // Handle quiet hours that span midnight (e.g., 22:00 to 08:00)
          const isInQuietHours =
            quietStart < quietEnd
              ? hour >= quietStart && hour < quietEnd
              : hour >= quietStart || hour < quietEnd

          if (isInQuietHours) {
            continue // Try another hour
          }
        }

        slotDate = candidateDate
      }

      // If we couldn't find a valid hour after multiple attempts, skip this day
      if (!slotDate) {
        continue
      }

      const slotType = shuffledQueue.shift()
      if (!slotType) break

      // Ensure minimum spacing from previous slot
      if (slots.length > 0) {
        const previousSlot = slots[slots.length - 1]
        const timeDiff = slotDate.getTime() - previousSlot.scheduledAt.getTime()
        if (timeDiff < MINUTES_BETWEEN_SLOTS * 60 * 1000) {
          slotDate.setTime(previousSlot.scheduledAt.getTime() + MINUTES_BETWEEN_SLOTS * 60 * 1000)
        }
      }

      // Final check: ensure slot is not in the past
      if (slotDate.getTime() < now.getTime()) {
        slotDate.setTime(now.getTime() + MINUTES_BETWEEN_SLOTS * 60 * 1000)
      }

      // Re-check quiet hours after spacing adjustment
      if (quietHours && slotDate) {
        const quietStart = parseHour(quietHours.start)
        const quietEnd = parseHour(quietHours.end)
        const hour = slotDate.getHours()
        const isInQuietHours =
          quietStart < quietEnd
            ? hour >= quietStart && hour < quietEnd
            : hour >= quietStart || hour < quietEnd

        if (isInQuietHours) {
          // Adjust to just after quiet hours
          // If quiet hours end at midnight (0), move to next day at that hour
          const quietEndHour = quietEnd
          const adjustedDate = new Date(slotDate)
          adjustedDate.setHours(quietEndHour, 0, 0, 0)

          // If we moved to next day, make sure it's still within bounds
          // End date is inclusive, so allow up to end of end date (23:59:59)
          const endOfEndDate = new Date(endDate)
          endOfEndDate.setHours(23, 59, 59, 999)
          if (adjustedDate.getTime() > endOfEndDate.getTime()) {
            // Skip this day if adjusting would push beyond end date
            continue
          }

          slotDate = adjustedDate
        }
      }

      slots.push({
        scheduledAt: slotDate,
        type: slotType,
      })

      // Mark this day as used
      usedDays.add(dayKey)
      slotsCreated++
      postIdx++
    }

    // Log distribution for this week
    if (slotsThisWeek > 0) {
      logger.info("Week slot distribution", {
        weekOffset,
        slotsThisWeek,
        slotsCreatedThisWeek: postIdx,
        candidateDaysCount: candidateDays.length,
        preferredDaysCount: numPreferredDays,
      })
    }

    weekOffset++

    // Safety check
    if (weekOffset > durationWeeks * 2) {
      logger.warn("Slot generation exceeded expected weeks, stopping", {
        slotsGenerated: slots.length,
        totalSlots,
        weekOffset,
      })
      break
    }
  }

  return slots.sort((a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime())
}
