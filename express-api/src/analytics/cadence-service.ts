import {
  agentClientEnum,
  agentsTable,
  and,
  cadenceSnapshotsTable,
  db,
  eq,
  gte,
  inArray,
  lte,
  memoriesTable,
  type CadenceSnapshot,
} from "@squib/db"
import logger from "@squib/logger"

export type AgentClient = (typeof agentClientEnum.enumValues)[number]

type AgentWithSettings = typeof agentsTable.$inferSelect & {
  settings?: {
    settings: Record<string, any>
  } | null
}

const ACTIONS_FOR_CADENCE = [
  "post",
  "reply",
  "comment",
  "quote",
  "like",
  "repost",
  "upvote",
  "downvote",
]
const DEFAULT_LOOKBACK_DAYS = 56
const SNAPSHOT_VERSION = 1
const HOUR_BLOCK_SIZE = 3
const QUIET_BLOCK_LENGTH = 6

export type CadenceComputationOptions = {
  lookbackDays?: number
}

type MemoryEvent = {
  action: string
  createdAt: Date
  platform: string
}

type SnapshotRecord = {
  snapshot: CadenceSnapshot
  sampleSize: number
  confidenceScore: number
}

export async function getLatestCadenceSnapshot(
  agentId: string,
  platform: AgentClient,
): Promise<CadenceSnapshot | null> {
  const existing = await db.query.cadenceSnapshotsTable.findFirst({
    where: and(
      eq(cadenceSnapshotsTable.agentId, agentId),
      eq(cadenceSnapshotsTable.platform, platform),
    ),
  })

  return existing?.snapshot ?? null
}

export async function recomputeCadenceSnapshot(
  agentId: string,
  platform: AgentClient,
  options?: CadenceComputationOptions,
): Promise<SnapshotRecord> {
  const lookbackDays = options?.lookbackDays ?? DEFAULT_LOOKBACK_DAYS
  const now = new Date()
  const lookbackStart = new Date(now.getTime() - lookbackDays * 24 * 60 * 60 * 1000)

  const agent = (await db.query.agentsTable.findFirst({
    where: eq(agentsTable.id, agentId),
    with: {
      settings: true,
    },
  })) as AgentWithSettings | null

  if (!agent) {
    throw new Error(`Agent ${agentId} not found`)
  }

  const timezone = extractTimezone(agent.settings?.settings) ?? "UTC"

  const events = await db
    .select({
      action: memoriesTable.action,
      createdAt: memoriesTable.createdAt,
      platform: memoriesTable.platform,
    })
    .from(memoriesTable)
    .where(
      and(
        eq(memoriesTable.agentId, agentId),
        eq(memoriesTable.platform, platform),
        gte(memoriesTable.createdAt, lookbackStart),
        lte(memoriesTable.createdAt, now),
        inArray(memoriesTable.action, ACTIONS_FOR_CADENCE),
      ),
    )

  const snapshot =
    events.length > 0
      ? buildSnapshotFromEvents(events, {
          agentId,
          platform,
          timezone,
          lookbackStart,
          now,
        })
      : buildFallbackSnapshot({
          agentId,
          platform,
          timezone,
          lookbackStart,
          now,
          settings: agent.settings?.settings,
        })

  await db
    .insert(cadenceSnapshotsTable)
    .values({
      agentId,
      platform,
      snapshot,
      dataWindowStart: new Date(snapshot.dataWindow.start),
      dataWindowEnd: new Date(snapshot.dataWindow.end),
      sampleSize: snapshot.sampleSize,
      confidenceScore: snapshot.confidenceScore,
      source: snapshot.source,
    })
    .onConflictDoUpdate({
      target: [cadenceSnapshotsTable.agentId, cadenceSnapshotsTable.platform],
      set: {
        snapshot,
        dataWindowStart: new Date(snapshot.dataWindow.start),
        dataWindowEnd: new Date(snapshot.dataWindow.end),
        sampleSize: snapshot.sampleSize,
        confidenceScore: snapshot.confidenceScore,
        source: snapshot.source,
        updatedAt: new Date(),
      },
    })

  logger.info(`Cadence snapshot recomputed for agent ${agentId} (${platform})`, {
    agentId,
    platform,
    sampleSize: snapshot.sampleSize,
    confidenceScore: snapshot.confidenceScore,
  })

  return {
    snapshot,
    sampleSize: snapshot.sampleSize,
    confidenceScore: snapshot.confidenceScore,
  }
}

function buildSnapshotFromEvents(
  events: MemoryEvent[],
  context: {
    agentId: string
    platform: string
    timezone: string
    lookbackStart: Date
    now: Date
  },
): CadenceSnapshot {
  const { timezone, platform, lookbackStart, now } = context
  const counts = {
    post: 0,
    reply: 0,
    comment: 0,
    quote: 0,
    like: 0,
    repost: 0,
    upvote: 0,
    downvote: 0,
  }
  const dayBuckets = new Map<string, number>()
  const hourBucketCounts = new Map<number, number>()
  const hourOfDayCounts = new Array(24).fill(0)

  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    weekday: "long",
    hour: "numeric",
    hour12: false,
  })

  let earliest = now

  for (const event of events) {
    const key = event.action as keyof typeof counts
    if (typeof counts[key] === "number") {
      counts[key] = (counts[key] ?? 0) + 1
    }
    if (event.createdAt < earliest) {
      earliest = event.createdAt
    }

    const { weekday, hour } = extractLocalTimeParts(event.createdAt, formatter)
    dayBuckets.set(weekday, (dayBuckets.get(weekday) ?? 0) + 1)
    const blockIndex = Math.floor(hour / HOUR_BLOCK_SIZE) * HOUR_BLOCK_SIZE
    hourBucketCounts.set(blockIndex, (hourBucketCounts.get(blockIndex) ?? 0) + 1)
    hourOfDayCounts[hour] = (hourOfDayCounts[hour] ?? 0) + 1
  }

  const dataWindowStart = earliest < lookbackStart ? lookbackStart : earliest
  const timeframeWeeks = Math.max(
    1,
    Math.round((now.getTime() - dataWindowStart.getTime()) / (7 * 24 * 60 * 60 * 1000)),
  )

  const snapshot: CadenceSnapshot = {
    version: SNAPSHOT_VERSION,
    timeframeWeeks,
    timezone,
    dataWindow: {
      start: dataWindowStart.toISOString(),
      end: now.toISOString(),
    },
    sampleSize: events.length,
    avgPostsPerWeek: roundToTwo((counts.post + counts.quote) / timeframeWeeks),
    avgRepliesPerWeek: roundToTwo((counts.reply + counts.comment) / timeframeWeeks),
    avgEngagementsPerWeek: roundToTwo(
      (counts.like + counts.repost + counts.upvote + counts.downvote) / timeframeWeeks,
    ),
    preferredDays: normalizeMap(dayBuckets),
    preferredHourBlocks: normalizeHourBlocks(hourBucketCounts),
    typeDistribution: normalizeTypeDistribution(counts),
    platformMix: {
      [platform]: 1,
    },
    quietHours: deriveQuietHours(hourOfDayCounts),
    confidenceScore: Math.min(1, events.length / 25),
    mode: "authentic",
    source: "memories",
  }

  return snapshot
}

function buildFallbackSnapshot(options: {
  agentId: string
  platform: string
  timezone: string
  lookbackStart: Date
  now: Date
  settings?: Record<string, any>
}): CadenceSnapshot {
  const defaultPostsPerWeek = options.settings?.maxPostsPerWeek ?? 3
  const defaultRepliesPerWeek =
    options.settings?.maxRepliesPerWeek ?? Math.max(1, Math.round(defaultPostsPerWeek / 2))
  const defaultEngagementsPerWeek = options.settings?.maxLikesPerWeek
    ? Math.round(options.settings.maxLikesPerWeek / 7)
    : Math.max(1, Math.round(defaultPostsPerWeek * 1.5))

  return {
    version: SNAPSHOT_VERSION,
    timeframeWeeks: Math.max(
      1,
      Math.round(
        (options.now.getTime() - options.lookbackStart.getTime()) / (7 * 24 * 60 * 60 * 1000),
      ),
    ),
    timezone: options.timezone,
    dataWindow: {
      start: options.lookbackStart.toISOString(),
      end: options.now.toISOString(),
    },
    sampleSize: 0,
    avgPostsPerWeek: defaultPostsPerWeek,
    avgRepliesPerWeek: defaultRepliesPerWeek,
    avgEngagementsPerWeek: defaultEngagementsPerWeek,
    preferredDays: [
      { day: "Tuesday", weight: 0.33 },
      { day: "Thursday", weight: 0.33 },
      { day: "Saturday", weight: 0.34 },
    ],
    preferredHourBlocks: [
      { startHour: 9, endHour: 12, weight: 0.5 },
      { startHour: 13, endHour: 16, weight: 0.3 },
      { startHour: 18, endHour: 21, weight: 0.2 },
    ],
    typeDistribution: {
      original: 0.6,
      reply: 0.2,
      comment: 0.1,
      repost: 0.05,
      engagement: 0.05,
    },
    platformMix: {
      [options.platform]: 1,
    },
    quietHours: { start: "00:00", end: "06:00" },
    confidenceScore: 0.2,
    mode: "authentic",
    source: "fallback",
  }
}

function extractTimezone(settings?: Record<string, any>): string | undefined {
  if (!settings) return undefined
  if (typeof settings.timezone === "string") return settings.timezone
  if (typeof settings.timeZone === "string") return settings.timeZone
  if (typeof settings.tz === "string") return settings.tz
  return undefined
}

function extractLocalTimeParts(
  date: Date,
  formatter: Intl.DateTimeFormat,
): { weekday: string; hour: number } {
  const parts = formatter.formatToParts(date)
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "Monday"
  const hourPart = parts.find((p) => p.type === "hour")?.value ?? "0"
  return { weekday, hour: Number.parseInt(hourPart, 10) || 0 }
}

function normalizeMap(bucket: Map<string, number>): CadenceSnapshot["preferredDays"] {
  const total = Array.from(bucket.values()).reduce((sum, count) => sum + count, 0)
  if (total === 0) return []
  return Array.from(bucket.entries())
    .map(([day, count]) => ({ day, weight: Number((count / total).toFixed(3)) }))
    .sort((a, b) => b.weight - a.weight)
}

function normalizeHourBlocks(bucket: Map<number, number>): CadenceSnapshot["preferredHourBlocks"] {
  const total = Array.from(bucket.values()).reduce((sum, count) => sum + count, 0)
  if (total === 0) return []
  return Array.from(bucket.entries())
    .map(([startHour, count]) => ({
      startHour,
      endHour: startHour + HOUR_BLOCK_SIZE,
      weight: Number((count / total).toFixed(3)),
    }))
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 8)
}

function normalizeTypeDistribution(
  counts: Record<string, number>,
): CadenceSnapshot["typeDistribution"] {
  const total =
    counts.post +
    counts.quote +
    counts.reply +
    counts.comment +
    counts.repost +
    counts.like +
    counts.upvote +
    counts.downvote
  if (total === 0) {
    return {
      original: 0.6,
      reply: 0.2,
      comment: 0.1,
      repost: 0.05,
      engagement: 0.05,
    }
  }

  const originals = counts.post + counts.quote
  const replies = counts.reply
  const comments = counts.comment
  const reposts = counts.repost + counts.quote * 0.2
  const engagements = counts.like + counts.upvote + counts.downvote

  return {
    original: Number((originals / total).toFixed(3)),
    reply: Number((replies / total).toFixed(3)),
    comment: Number((comments / total).toFixed(3)),
    repost: Number((reposts / total).toFixed(3)),
    engagement: Number((engagements / total).toFixed(3)),
  }
}

function deriveQuietHours(hourCounts: number[]): { start: string; end: string } | null {
  if (!hourCounts.length) return null

  let minSum = Number.POSITIVE_INFINITY
  let minStart = 0

  for (let start = 0; start < 24; start++) {
    let sum = 0
    for (let offset = 0; offset < QUIET_BLOCK_LENGTH; offset++) {
      const hour = (start + offset) % 24
      sum += hourCounts[hour] ?? 0
    }
    if (sum < minSum) {
      minSum = sum
      minStart = start
    }
  }

  return {
    start: `${String(minStart).padStart(2, "0")}:00`,
    end: `${String((minStart + QUIET_BLOCK_LENGTH) % 24).padStart(2, "0")}:00`,
  }
}

function roundToTwo(value: number): number {
  return Number(value.toFixed(2))
}
