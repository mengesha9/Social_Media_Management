import {
  actionClassificationsTable,
  actionsTable,
  classifyAction,
  db,
  eq,
  isNull,
  type AgentClient,
} from "@squib/db"
import logger from "@squib/logger"

const DEFAULT_CLASSIFICATION_BATCH_SIZE = Number(
  process.env.CLASSIFICATION_BACKFILL_BATCH ?? 200,
)
const DEFAULT_CLASSIFICATION_INTERVAL_MS = Number(
  process.env.CLASSIFICATION_JOB_INTERVAL_MS ?? 5 * 60 * 1000,
)

async function classifyMissingActions(limit: number) {
  const rows = await db
    .select({
      actionId: actionsTable.id,
      agentId: actionsTable.agentId,
      client: actionsTable.client,
      type: actionsTable.type,
      data: actionsTable.data,
    })
    .from(actionsTable)
    .leftJoin(
      actionClassificationsTable,
      eq(actionClassificationsTable.actionId, actionsTable.id),
    )
    .where(isNull(actionClassificationsTable.actionId))
    .limit(limit)

  if (rows.length === 0) {
    return 0
  }

  await Promise.all(
    rows.map(async (row) => {
      try {
        const classification = classifyAction({
          actionType: row.type,
          client: row.client,
          data: row.data,
        })

        await db
          .insert(actionClassificationsTable)
          .values({
            actionId: row.actionId,
            agentId: row.agentId,
            client: row.client as AgentClient,
            postType: classification.postType,
            intent: classification.intent,
            contentTheme: classification.contentTheme,
            confidence: classification.confidence,
            classifierVersion: "heuristic_v1",
            source: "heuristic",
            metadata: classification.metadata,
          })
          .onConflictDoUpdate({
            target: actionClassificationsTable.actionId,
            set: {
              postType: classification.postType,
              intent: classification.intent,
              contentTheme: classification.contentTheme,
              confidence: classification.confidence,
              metadata: classification.metadata,
              updatedAt: new Date(),
            },
          })
      } catch (error) {
        logger.warn("Failed to backfill action classification", {
          actionId: row.actionId,
          agentId: row.agentId,
          error,
        })
      }
    }),
  )

  return rows.length
}

export async function runClassificationBackfillOnce() {
  const limit = DEFAULT_CLASSIFICATION_BATCH_SIZE
  let processed = 0
  do {
    processed = await classifyMissingActions(limit)
  } while (processed === limit)
}

export function startClassificationBackfillJob() {
  const enabled = process.env.ENABLE_CLASSIFICATION_JOB === "true"
  if (!enabled) {
    logger.info("Action classification job disabled (set ENABLE_CLASSIFICATION_JOB=true to enable)")
    return
  }

  runClassificationBackfillOnce().catch((error) => {
    logger.error("Initial action classification backfill failed", { error })
  })

  const interval = DEFAULT_CLASSIFICATION_INTERVAL_MS
  setInterval(() => {
    classifyMissingActions(DEFAULT_CLASSIFICATION_BATCH_SIZE).catch((error) => {
      logger.error("Recurring action classification run failed", { error })
    })
  }, interval)

  logger.info(
    `Action classification job started (every ${(interval / (60 * 1000)).toFixed(1)} minutes)`,
  )
}

