import {
  actionsTable,
  agentsTable,
  and,
  db,
  eq,
  gte,
  InferSelectModel,
  isNotNull,
  userMetadataTable,
} from "@squib/db"
import logger from "@squib/logger"
import { Router } from "express"
import { trackFirstPostApproval } from "../referrals/referral-tracking"

const router = Router()

router.post("/approved/:id", async (req, res) => {
  const { id } = req.params
  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const { postAt, status } = req.body

    let updateData: Partial<InferSelectModel<typeof actionsTable>> = {
      status: status,
      updatedAt: new Date(),
      postAt: postAt ? new Date(postAt) : new Date(),
    }

    await db.update(actionsTable).set(updateData).where(eq(actionsTable.id, id))

    // Track first post approval for referral milestone
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
      with: {
        agent: {
          columns: {
            userId: true,
          },
        },
      },
    })

    if (action?.agent?.userId) {
      trackFirstPostApproval(action.agent.userId).catch((err) =>
        logger.error("Error tracking first post approval for referral", { error: err }),
      )
    }

    res.json({ message: "Action approved successfully" })
  } catch (error) {
    logger.error("Error approving action:", error)
    res.status(500).json({ error: "Failed to approve action" })
  }
})

router.put("/status/:id", async (req, res) => {
  const { id } = req.params
  // Scheduling action
  if (!id) {
    return res.status(400).json({ error: "Missing action ID" })
  }

  try {
    const { status, postAt } = req.body

    let updateData: Partial<InferSelectModel<typeof actionsTable>> = {
      status: status,
      updatedAt: new Date(),
    }

    if (postAt) {
      updateData.postAt = new Date(postAt)
    } else if (status === "pending") {
      // Clear postAt when canceling
      updateData.postAt = null
    }

    await db.update(actionsTable).set(updateData).where(eq(actionsTable.id, id))
    res.json({ message: "Action status updated successfully" })
  } catch (error) {
    logger.error("Error updating action status:", error)
    res.status(500).json({ error: "Failed to update action status" })
  }
})

// New endpoint to get scheduled actions by agent ID
router.get("/scheduled/:agentId", async (req, res) => {
  const { agentId } = req.params
  if (!agentId) {
    return res.status(400).json({ error: "Missing agent ID" })
  }

  try {
    const scheduledActions = await db.query.actionsTable.findMany({
      where: and(
        eq(actionsTable.agentId, agentId),
        eq(actionsTable.status, "scheduled"),
        isNotNull(actionsTable.postAt),
        gte(actionsTable.postAt, new Date()), // Only future actions
      ),
      orderBy: (actions, { asc }) => [asc(actions.postAt)],
    })

    res.json(scheduledActions)
  } catch (error) {
    logger.error("Error retrieving scheduled actions:", error)
    res.status(500).json({ error: "Failed to retrieve scheduled actions" })
  }
})

// New endpoint to get action info by action ID
router.get("/info/:id", async (req, res) => {
  const { id } = req.params
  if (!id) {
    return res.status(400).json({ error: "Missing action ID" })
  }

  try {
    const action = await db.query.actionsTable.findFirst({
      where: eq(actionsTable.id, id),
    })

    if (!action) {
      return res.status(404).json({ error: "Action not found" })
    }

    res.json(action)
  } catch (error) {
    logger.error("Error retrieving action info:", error)
    res.status(500).json({ error: "Failed to retrieve action info" })
  }
})

router.get("/timezone/:agentId", async (req, res) => {
  const { agentId } = req.params
  if (!agentId) {
    return res.status(400).json({ error: "Missing agent ID" })
  }

  try {
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    if (!agent.userId) {
      return res.status(404).json({ error: "Agent has no associated user" })
    }

    const userMetadata = await db.query.userMetadataTable.findFirst({
      where: eq(userMetadataTable.userId, agent.userId),
    })

    if (!userMetadata) {
      return res.json({ timezone: "America/New_York" })
    }

    res.json({ timezone: userMetadata.timezone })
  } catch (error) {
    logger.error("Error retrieving user timezone:", error)
    res.status(500).json({ error: "Failed to retrieve user timezone" })
  }
})

// DEPRECATED: Migrated to tRPC (trpc.actions.autoSchedule.mutate)
// See express-api/src/trpc/routers/actions-router.ts
// router.post("/auto-schedule", async (req, res) => {
//   const { agentId, durationWeeks, mode, platform } = req.body ?? {}

//   if (!agentId) {
//     return res.status(400).json({ error: "agentId is required" })
//   }

//   const parsedDuration = Number(durationWeeks)
//   const normalizedDuration =
//     Number.isFinite(parsedDuration) && parsedDuration > 0 ? parsedDuration : undefined

//   logger.info("Auto schedule route handler", {
//     agentId,
//     rawDurationWeeks: durationWeeks,
//     parsedDuration,
//     normalizedDuration,
//     mode,
//     platform,
//   })

//   try {
//     const result = await autoScheduleAgent({
//       agentId,
//       durationWeeks: normalizedDuration,
//       mode,
//       platform,
//     })

//     res.json({ data: result })
//   } catch (error) {
//     logger.error("Auto schedule failed", {
//       agentId,
//       error: error instanceof Error ? error.message : error,
//     })
//     res.status(500).json({ error: "Failed to auto schedule actions" })
//   }
// })

export default router
