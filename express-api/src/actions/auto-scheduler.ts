import {
  actionClassificationsTable,
  actionsTable,
  agentsTable,
  CadenceSnapshot,
  cadenceSnapshotsTable,
  db,
  eq,
  and,
  desc,
  isNotNull,
  or,
  inArray,
  type AgentClient,
  type ActionClassification,
  type Action,
} from "@squib/db"
import logger from "@squib/logger"
import { recomputeCadenceSnapshot } from "../analytics/cadence-service"

// Threshold for switching from synchronous to asynchronous generation
const SYNC_GENERATION_THRESHOLD = 2 // weeks
const MAX_SYNC_POSTS = 20 // Maximum posts to generate synchronously
// Cap for testing: limit posts per week even if cadence is high
const MAX_POSTS_PER_WEEK_FOR_TESTING = 3 // Cap posts per week for testing (1-3 posts)

type SchedulingMode = "authentic" | "engagement_max"

type AutoScheduleRequest = {
  agentId: string
  durationWeeks?: number
  mode?: SchedulingMode
  platform?: AgentClient
}

type PendingActionWithClassification = {
  id: string
  agentId: string
  client: AgentClient
  type: string
  status: string
  data: any
  classification?: ActionClassification | null
}

type Slot = {
  scheduledAt: Date
  type: "original" | "reply" | "comment" | "repost" | "engagement"
}

const DEFAULT_DURATION_WEEKS = 4
const MINUTES_BETWEEN_SLOTS = 90

const SLOT_TYPE_TO_ACTION: Record<Slot["type"], (typeof actionsTable.type.enumValues)[number]> = {
  original: "post",
  reply: "reply",
  comment: "comment",
  repost: "repost",
  engagement: "like",
}

const DAY_MAP: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}

export async function autoScheduleAgent(request: AutoScheduleRequest) {
  const mode: SchedulingMode = request.mode ?? "authentic"
  const rawDuration = Number(request.durationWeeks ?? DEFAULT_DURATION_WEEKS)
  const safeDuration = Number.isFinite(rawDuration) ? rawDuration : DEFAULT_DURATION_WEEKS
  const durationWeeks = Math.max(1, Math.min(8, safeDuration))
  
  // Log the duration to debug timeframe selection
  logger.info("Auto schedule request received", {
    requestedDuration: request.durationWeeks,
    rawDuration,
    safeDuration,
    finalDurationWeeks: durationWeeks,
    mode,
  })

  const agent = await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, request.agentId),
  })

  if (!agent) {
    throw new Error("Agent not found")
  }

  const platform: AgentClient = request.platform ?? (agent.client as AgentClient)

  // Clear all existing scheduled/pending actions with postAt before auto-scheduling
  // This ensures clean slate for testing timeframe selection
  const clearedCount = await clearScheduledActions(agent.id, platform)
  logger.info("Cleared existing scheduled actions before auto-schedule", {
    agentId: agent.id,
    platform,
    clearedCount,
  })

  const snapshot = await getCadenceSnapshot(agent.id, platform, true)
  const pendingActions = await getPendingActions(agent.id, platform)

  const slots = generateSlots(snapshot, durationWeeks, mode)
  
  // Smart generation logic: Only generate synchronously for small calendars to keep it fast
  // For testing: 1 week with ≤5 posts = generate sync (fast, ~10-60s)
  // For larger calendars: use placeholders (instant, content generated async later)
  const slotCount = slots.length
  const shouldGenerateSync = durationWeeks <= SYNC_GENERATION_THRESHOLD && slotCount <= MAX_SYNC_POSTS
  
  logger.info("Starting auto-schedule with post generation", {
    agentId: agent.id,
    platform,
    durationWeeks,
    slotCount: slots.length,
    existingPendingActions: pendingActions.length,
    shouldGenerateSync,
    generationStrategy: shouldGenerateSync ? "synchronous" : "placeholder",
  })
  
  const { scheduled, placeholders, generated } = await assignActionsToSlots(
    agent.id,
    platform,
    slots,
    pendingActions,
    shouldGenerateSync,
  )

  logger.info("Auto schedule completed", {
    agentId: agent.id,
    platform,
    scheduledCount: scheduled.length,
    placeholderCount: placeholders.length,
    generatedCount: generated.length,
    generationMode: shouldGenerateSync ? "synchronous" : "placeholder",
  })

  return {
    scheduledCount: scheduled.length,
    placeholderCount: placeholders.length,
    generatedCount: generated.length,
    scheduledActions: scheduled,
    placeholderActions: placeholders,
    generatedActions: generated,
  }
}

/**
 * Clear all scheduled/pending actions with postAt timestamps for an agent
 * This is called before auto-scheduling to ensure clean slate
 */
async function clearScheduledActions(agentId: string, platform: AgentClient): Promise<number> {
  try {
    // First, get all action IDs that will be deleted to clean up classifications
    const actionsToDelete = await db
      .select({ id: actionsTable.id })
      .from(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, agentId),
          eq(actionsTable.client, platform),
          isNotNull(actionsTable.postAt),
          or(
            eq(actionsTable.status, "scheduled"),
            eq(actionsTable.status, "pending"),
          ) as any,
        ),
      )

    // Delete related action classifications first (to avoid foreign key constraints)
    if (actionsToDelete.length > 0) {
      const actionIds = actionsToDelete.map((a) => a.id)
      await db
        .delete(actionClassificationsTable)
        .where(inArray(actionClassificationsTable.actionId, actionIds))
    }

    // Then delete the actions
    const deletedActions = await db
      .delete(actionsTable)
      .where(
        and(
          eq(actionsTable.agentId, agentId),
          eq(actionsTable.client, platform),
          isNotNull(actionsTable.postAt),
          or(
            eq(actionsTable.status, "scheduled"),
            eq(actionsTable.status, "pending"),
          ) as any,
        ),
      )
      .returning({ id: actionsTable.id })

    return deletedActions.length
  } catch (error) {
    logger.error("Error clearing scheduled actions", {
      agentId,
      platform,
      error: error instanceof Error ? error.message : String(error),
    })
    return 0
  }
}

async function getCadenceSnapshot(agentId: string, platform: AgentClient, autoRecompute: boolean = false): Promise<CadenceSnapshot> {
  const snapshotRow = await db.query.cadenceSnapshotsTable.findFirst({
    where: and(eq(cadenceSnapshotsTable.agentId, agentId), eq(cadenceSnapshotsTable.platform, platform)),
  })

  if (snapshotRow?.snapshot) {
    return snapshotRow.snapshot
  }

  // Optionally try to recompute if missing
  if (autoRecompute) {
    try {
      const recomputed = await recomputeCadenceSnapshot(agentId, platform)
      return recomputed.snapshot
    } catch (error) {
      logger.warn("Failed to auto-recompute cadence snapshot, using fallback", {
        agentId,
        platform,
        error: error instanceof Error ? error.message : String(error),
      })
    }
  }

  return {
    version: 1,
    timeframeWeeks: 4,
    timezone: "UTC",
    dataWindow: {
      start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      end: new Date().toISOString(),
    },
    sampleSize: 0,
    // Set to 1 post/week for fast testing (1 week = 1 post, 4 weeks = 4 posts)
    avgPostsPerWeek: 1,
    avgRepliesPerWeek: 2,
    avgEngagementsPerWeek: 3,
    preferredDays: [
      { day: "tuesday", weight: 0.3 },
      { day: "thursday", weight: 0.3 },
      { day: "saturday", weight: 0.4 },
    ],
    preferredHourBlocks: [
      { startHour: 9, endHour: 12, weight: 0.5 },
      { startHour: 12, endHour: 15, weight: 0.3 },
      { startHour: 18, endHour: 21, weight: 0.2 },
    ],
    typeDistribution: {
      original: 0.6,
      reply: 0.15,
      comment: 0.1,
      repost: 0.05,
      engagement: 0.1,
    },
    platformMix: { [platform]: 1 },
    quietHours: { start: "00:00", end: "06:00" },
    confidenceScore: 0.2,
    mode: "authentic",
    source: "fallback",
  }
}

async function getPendingActions(agentId: string, platform: AgentClient): Promise<PendingActionWithClassification[]> {
  const rows = await db
    .select({
      action: actionsTable,
      classification: actionClassificationsTable,
    })
    .from(actionsTable)
    .leftJoin(
      actionClassificationsTable,
      eq(actionClassificationsTable.actionId, actionsTable.id),
    )
    .where(
      and(
        eq(actionsTable.agentId, agentId),
        eq(actionsTable.status, "pending"),
        eq(actionsTable.client, platform),
        eq(actionsTable.type, "post"), // Only fetch posts for auto-scheduling
      ),
    )
    .orderBy(desc(actionsTable.createdAt))

  // Filter out placeholder actions - only use posts that have actual content
  const actionsWithContent = rows
    .map((row) => ({
      ...(row.action as PendingActionWithClassification),
      classification: row.classification,
    }))
    .filter((action) => {
      // Exclude placeholder actions (actions with placeholder flag in data)
      if (!action.data || typeof action.data !== "object") return false
      const data = action.data as any
      return !data.placeholder
    })

  return actionsWithContent
}

/**
 * Generate time slots for scheduling posts
 * 
 * Key behavior: Ensures even distribution with max 1 post per calendar day
 * - Uses preferred days first, then fills other days if needed
 * - Prevents clustering multiple posts on the same day
 * - Distributes posts evenly across available days in the timeframe
 */
function generateSlots(snapshot: CadenceSnapshot, durationWeeks: number, mode: SchedulingMode): Slot[] {
  const now = new Date()
  // Calculate total posts needed: avgPostsPerWeek * durationWeeks
  // Apply cap for testing: limit to MAX_POSTS_PER_WEEK_FOR_TESTING even if cadence is high
  const rawPostsPerWeek = snapshot.avgPostsPerWeek
  const cappedPostsPerWeek = Math.min(rawPostsPerWeek, MAX_POSTS_PER_WEEK_FOR_TESTING)
  const basePosts = Math.round(cappedPostsPerWeek * durationWeeks)
  const totalOriginal = Math.max(1, basePosts)
  
  // Calculate engagement actions per week (replies + comments + likes/reposts)
  const rawRepliesPerWeek = snapshot.avgRepliesPerWeek || 0
  const rawEngagementsPerWeek = snapshot.avgEngagementsPerWeek || 0
  
  // Apply same cap for testing consistency
  const cappedRepliesPerWeek = Math.min(rawRepliesPerWeek, MAX_POSTS_PER_WEEK_FOR_TESTING)
  const cappedEngagementsPerWeek = Math.min(rawEngagementsPerWeek, MAX_POSTS_PER_WEEK_FOR_TESTING)
  
  const totalReplies = Math.round(cappedRepliesPerWeek * durationWeeks)
  const totalEngagements = Math.round(cappedEngagementsPerWeek * durationWeeks)
  
  // Use typeDistribution to split engagement types
  const distribution = snapshot.typeDistribution || {
    original: 0.6,
    reply: 0.15,
    comment: 0.1,
    repost: 0.05,
    engagement: 0.1,
  }
  
  // Calculate type targets based on weekly averages and distribution
  // Avoid division by zero
  const replyCommentTotal = distribution.reply + distribution.comment
  const repostEngagementTotal = distribution.repost + distribution.engagement
  
  const typeTargets = {
    original: totalOriginal,
    // Split replies and comments from avgRepliesPerWeek using distribution
    reply: replyCommentTotal > 0 
      ? Math.round(totalReplies * (distribution.reply / replyCommentTotal))
      : Math.round(totalReplies * 0.6), // Default 60% reply, 40% comment if no distribution
    comment: replyCommentTotal > 0
      ? Math.round(totalReplies * (distribution.comment / replyCommentTotal))
      : Math.round(totalReplies * 0.4),
    // Split repost and engagement from avgEngagementsPerWeek
    repost: repostEngagementTotal > 0
      ? Math.round(totalEngagements * (distribution.repost / repostEngagementTotal))
      : Math.round(totalEngagements * 0.3), // Default 30% repost, 70% engagement if no distribution
    engagement: repostEngagementTotal > 0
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
  
  const totalSlots = typeTargets.original + typeTargets.reply + typeTargets.comment + typeTargets.repost + typeTargets.engagement
  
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
  })
  
  if (totalSlots === 0) return []

  const slots: Slot[] = []
  const preferredDays = normalizeWeights(snapshot.preferredDays)
  const preferredHours = normalizeWeights(snapshot.preferredHourBlocks)
  const quietHours = snapshot.quietHours

  const dayWeights = preferredDays.length > 0 ? preferredDays : [{ day: "tuesday", weight: 1 }]
  const hourWeights = preferredHours.length > 0 ? preferredHours : [{ startHour: 9, endHour: 12, weight: 1 }]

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

  const endDate = new Date(now.getTime() + durationWeeks * 7 * 24 * 60 * 60 * 1000)
  
  logger.info("Slot generation date range", {
    startDate: now.toISOString(),
    endDate: endDate.toISOString(),
    durationWeeks,
    daysSpan: Math.round((endDate.getTime() - now.getTime()) / (24 * 60 * 60 * 1000)),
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
    const totalSlotsPerWeek = Math.round(cappedPostsPerWeek + cappedRepliesPerWeek + cappedEngagementsPerWeek)
    const slotsThisWeek = Math.min(totalSlotsPerWeek, totalSlots - slotsCreated)
    
    // FIXED: Distribute slots evenly across available days with max 1 slot per day
    // Strategy: Use preferred days first, but if we need more slots than preferred days,
    // distribute across all 7 days of the week to avoid clustering
    const numPreferredDays = dayWeights.length
    const maxPostsPerDay = 1 // Limit to 1 post per day to ensure even distribution
    
    // Build list of candidate days for this week
    // Start with preferred days, then fill with other days if needed
    const candidateDays: Array<{ dayIndex: number; dayName: string; isPreferred: boolean; weight: number }> = []
    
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
      const preferredDayIndices = new Set(candidateDays.map(d => d.dayIndex))
      for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
        if (!preferredDayIndices.has(dayIdx)) {
          const dayName = Object.keys(DAY_MAP).find(k => DAY_MAP[k] === dayIdx) || ""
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
      
      // Skip if beyond end date
      if (dayDate.getTime() > endDate.getTime() || dayDate.getTime() > effectiveWeekEnd.getTime()) {
        continue
      }
      
      // Check if this day already has a slot (format: "YYYY-MM-DD")
      const month = String(dayDate.getMonth() + 1).padStart(2, '0')
      const day = String(dayDate.getDate()).padStart(2, '0')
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
        const baseHour = randomInt(selectedHourBlock.startHour, Math.min(selectedHourBlock.endHour - 1, 22))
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
          const isInQuietHours = quietStart < quietEnd
            ? (hour >= quietStart && hour < quietEnd)
            : (hour >= quietStart || hour < quietEnd)
          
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
        const isInQuietHours = quietStart < quietEnd
          ? (hour >= quietStart && hour < quietEnd)
          : (hour >= quietStart || hour < quietEnd)
        
        if (isInQuietHours) {
          // Adjust to just after quiet hours
          // If quiet hours end at midnight (0), move to next day at that hour
          const quietEndHour = quietEnd
          const adjustedDate = new Date(slotDate)
          adjustedDate.setHours(quietEndHour, 0, 0, 0)
          
          // If we moved to next day, make sure it's still within bounds
          if (adjustedDate.getTime() > endDate.getTime()) {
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

async function assignActionsToSlots(
  agentId: string,
  platform: AgentClient,
  slots: Slot[],
  actions: PendingActionWithClassification[],
  shouldGenerateSync: boolean = false,
) {
  // Assign actions to slots - now supports mixed slot types (original, reply, comment, repost, engagement)
  const scheduled: { actionId: string; scheduledAt: Date }[] = []
  const placeholders: { actionId: string; scheduledAt: Date }[] = []
  const generated: { actionId: string; scheduledAt: Date }[] = []

  const actionPools = new Map<Slot["type"], PendingActionWithClassification[]>()
  // Initialize pools for all slot types
  const slotTypes = new Set(slots.map(s => s.type))
  slotTypes.forEach((slotType) => {
    if (!actionPools.has(slotType)) {
      actionPools.set(slotType, [])
    }
  })

  // All actions passed here are posts (filtered in getPendingActions)
  // Only assign existing posts to "original" slots
  // Engagement actions are created fresh as placeholders
  for (const action of actions) {
    const classificationType = action.classification?.postType ?? normalizeActionType(action.type)
    const pool = actionPools.get(classificationType as Slot["type"])
    if (pool) {
      pool.push(action)
    } else {
      // Fallback to original pool if classification doesn't match
      const originalPool = actionPools.get("original")
      if (originalPool) {
        originalPool.push(action)
      }
    }
  }

  // Sort pools by confidence
  Array.from(actionPools.entries()).forEach(([type, pool]) => {
    pool.sort((a, b) => {
      const aScore = a.classification?.confidence ?? 0
      const bScore = b.classification?.confidence ?? 0
      return bScore - aScore
    })
  })

  for (const slot of slots) {
    // For engagement actions (reply, comment, repost, engagement), always create placeholders
    // They don't have pre-existing content and don't need generation - just time slot allocation
    const isEngagementSlot = slot.type !== "original"
    
    if (isEngagementSlot) {
      // Create placeholder immediately for engagement actions
      const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
      placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
    } else {
      // For original (post) slots: try to assign existing post or generate
      const pool = actionPools.get(slot.type)
      const candidate = pool && pool.length > 0 ? pool.shift() : undefined
      
      if (candidate) {
        // Assign existing post to slot
        // Keep status as "pending" so posts go to approval queue
        await db
          .update(actionsTable)
          .set({
            status: "pending", // Keep pending for approval
            postAt: slot.scheduledAt, // Assign timestamp from auto-schedule
            updatedAt: new Date(),
          })
          .where(eq(actionsTable.id, candidate.id))

        scheduled.push({ actionId: candidate.id, scheduledAt: slot.scheduledAt })
      } else {
        // No existing post available - either generate or create placeholder
        if (shouldGenerateSync && slot.type === "original") {
          // Generate post synchronously for small calendars
          try {
            const generatedAction = await generatePostForSlot(agentId, platform, slot.scheduledAt)
            if (generatedAction) {
              generated.push({ actionId: generatedAction.id, scheduledAt: slot.scheduledAt })
            } else {
              // Fallback to placeholder if generation fails
              const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
              placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
            }
          } catch (error) {
            logger.error("Failed to generate post for slot, creating placeholder", {
              agentId,
              platform,
              slotTime: slot.scheduledAt.toISOString(),
              error: error instanceof Error ? error.message : String(error),
            })
            // Fallback to placeholder on error
            const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
            placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
          }
        } else {
          // Create placeholder for large calendars or failed generation
          const placeholder = await createPlaceholderForSlot(agentId, platform, slot)
          placeholders.push({ actionId: placeholder.id, scheduledAt: slot.scheduledAt })
        }
      }
    }
  }

  return { scheduled, placeholders, generated }
}

function normalizeActionType(actionType: string): Slot["type"] {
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

function normalizeWeights<T extends { weight: number }>(items: T[]): T[] {
  if (!items || items.length === 0) return []
  const totalWeight = items.reduce((sum, item) => sum + item.weight, 0)
  if (totalWeight === 0) return items
  return items
    .map((item) => ({ ...item, weight: item.weight / totalWeight }))
    .sort((a, b) => b.weight - a.weight)
}

function getUpcomingDate(startDate: Date, targetDay: number) {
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

function parseHour(value: string): number {
  const [hour] = value.split(":").map(Number)
  return isNaN(hour) ? 0 : hour
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function shuffle<T>(array: T[]): T[] {
  const result = [...array]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

function buildPlaceholderActionData(
  platform: AgentClient,
  slotType: Slot["type"],
  actionType: (typeof actionsTable.type.enumValues)[number],
): Action {
  // For engagement actions (reply, comment, repost, like), these are time slot allocations
  // No content generation needed - target will be discovered at execution time
  const isEngagementAction = slotType !== "original"
  
  const placeholderEnvelope = {
    client: platform,
    placeholder: true,
    slotType,
    actionType,
    note: isEngagementAction 
      ? "Auto-scheduled engagement slot - target to be discovered at execution time"
      : "Auto-schedule placeholder",
  }

  return placeholderEnvelope as unknown as Action
}

/**
 * Helper function to call sigma-engine /create-post endpoint
 */
export async function callSigmaCreatePost(
  agentId: string,
  platform: AgentClient,
  actionId?: string,
  subreddit?: string,
): Promise<{ success: boolean; error?: string }> {
  const sigmaUrl = process.env.SIGMA_URL
  const sigmaSecret = process.env.SIGMA_SECRET

  if (!sigmaUrl || !sigmaSecret) {
    logger.error("[callSigmaCreatePost] Missing SIGMA_URL or SIGMA_SECRET env vars")
    return { success: false, error: "Sigma engine configuration missing" }
  }

  try {
    // For auto-generation, pass empty context (or undefined)
    // Sigma-engine now allows empty context when actionId is provided (for auto-scheduling)
    // Platform clients will treat empty/undefined context as auto-generation trigger
    const requestBody: any = {
      agentId,
      context: "", // Empty string triggers auto-generation in platform clients
      imageIds: [],
      generateVariations: false,
      analyzeImages: false,
      generateAIImages: false,
    }

    // Add actionId if provided (for updating existing placeholder action)
    if (actionId) {
      requestBody.actionId = actionId
    }

    // Add subreddit for Reddit platform
    if (platform === "reddit" && subreddit) {
      requestBody.subreddit = subreddit
    }

    const response = await fetch(`${sigmaUrl}/create-post`, {
      method: "POST",
      headers: {
        "X-Sigma-Secret": sigmaSecret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      const errorText = await response.text()
      logger.error(`[callSigmaCreatePost] Failed to generate post: ${response.status} ${errorText}`)
      return { success: false, error: `Sigma engine returned status ${response.status}: ${errorText}` }
    }

    return { success: true }
  } catch (error) {
    logger.error(`[callSigmaCreatePost] Error generating post:`, error)
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}

/**
 * Generate a post for a specific slot (synchronous generation)
 */
async function generatePostForSlot(
  agentId: string,
  platform: AgentClient,
  scheduledAt: Date,
): Promise<{ id: string } | null> {
  // Pre-create action with placeholder data, status=pending, and postAt
  // Post generation will fill in the content
  const placeholderType = SLOT_TYPE_TO_ACTION["original"] // Only posts for auto-scheduling
  const placeholderData = buildPlaceholderActionData(platform, "original", placeholderType)

  // For Reddit, we need to select a subreddit
  // Sigma-engine will handle subreddit selection automatically if not provided
  // For auto-scheduling, we'll let sigma-engine pick (passing "auto" or undefined)
  let subreddit: string | undefined = platform === "reddit" ? "auto" : undefined

  const [placeholderAction] = await db
    .insert(actionsTable)
    .values({
      agentId,
      client: platform,
      type: placeholderType,
      status: "pending", // Pending for approval
      postAt: scheduledAt, // Scheduled time
      data: placeholderData,
    })
    .returning({ id: actionsTable.id })

  // Call sigma-engine to generate post content and update the action
  logger.info("Generating post for auto-scheduled slot", {
    actionId: placeholderAction.id,
    agentId,
    platform,
    scheduledAt: scheduledAt.toISOString(),
  })
  
  const result = await callSigmaCreatePost(agentId, platform, placeholderAction.id, subreddit)

  if (!result.success) {
    // If generation fails, delete the placeholder and return null
    logger.error("Post generation failed, deleting placeholder", {
      actionId: placeholderAction.id,
      agentId,
      error: result.error,
    })
    await db.delete(actionsTable).where(eq(actionsTable.id, placeholderAction.id))
    return null
  }

  // Poll for post generation to complete and update the action
  // Post generation can take 5-30 seconds, but we use shorter timeout for faster testing
  // Reduced timeout: 30 seconds max (was 60) to fail faster if generation is stuck
  const maxWaitTime = 30000 // 30 seconds (reduced from 60 for faster testing)
  const pollInterval = 1500 // Check every 1.5 seconds (was 2) for faster detection
  const startTime = Date.now()
  
  while (Date.now() - startTime < maxWaitTime) {
    await new Promise((resolve) => setTimeout(resolve, pollInterval))
    
    // Check if action was updated with content
    const updatedAction = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, placeholderAction.id),
    })

    if (updatedAction) {
      // Check if content was generated (has content field and not placeholder)
      const hasContent = updatedAction.data && 
        typeof updatedAction.data === 'object' &&
        !isPlaceholderAction(updatedAction.data) &&
        (updatedAction.data as any).content !== undefined

      if (hasContent) {
        logger.info("Post generation completed successfully", {
          actionId: placeholderAction.id,
          agentId,
          waitTime: Date.now() - startTime,
        })
        return { id: placeholderAction.id }
      }
    }
  }

  // If still placeholder after waiting, generation may have failed or is still in progress
  logger.warn("Post generation timeout - content may still be generating", {
    actionId: placeholderAction.id,
    agentId,
    waitTime: Date.now() - startTime,
  })
  // Return the action anyway - content might update asynchronously
  return { id: placeholderAction.id }
}

/**
 * Check if an action is a placeholder (has placeholder flag in data)
 */
export function isPlaceholderAction(data: any): boolean {
  if (!data || typeof data !== "object") return false
  return Boolean((data as any).placeholder)
}

/**
 * Create a placeholder action for a slot (for large calendars or when generation fails)
 */
async function createPlaceholderForSlot(
  agentId: string,
  platform: AgentClient,
  slot: Slot,
): Promise<{ id: string }> {
  const placeholderType = SLOT_TYPE_TO_ACTION[slot.type]
  const placeholderData = buildPlaceholderActionData(platform, slot.type, placeholderType)

  const [placeholderAction] = await db
    .insert(actionsTable)
    .values({
      agentId,
      client: platform,
      type: placeholderType,
      status: "pending", // Keep pending for approval
      postAt: slot.scheduledAt, // Assign timestamp from auto-schedule
      data: placeholderData,
    })
    .returning({ id: actionsTable.id })

  return placeholderAction
}


