import { actionsTable } from "@squib/db"
import { db } from "@squib/db"
import { and, eq, gt, isNotNull } from "drizzle-orm"
import { Router } from "express"

const router = Router()

// route to create a new action
router.post("/register", async (req, res) => {
  const { agentId, type, status, client, data } = req.body
  if (!agentId || !type || !status || !client || !data) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  try {
    await db.insert(actionsTable).values({
      agentId,
      type,
      status,
      client,
      data,
    })
    res.json({ message: "Action registered successfully" })
  } catch (error) {
    console.error("Error registering action:", error)
    res.status(500).json({ error: "Failed to register action" })
  }
})

router.post("/approved/:id", async (req, res) => {
  const { id } = req.params
  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const { postAt, status } = req.body

    const updateData: any = {
      status: status,
      updatedAt: postAt ? new Date(postAt) : new Date(),
    }

    await db.update(actionsTable).set(updateData).where(eq(actionsTable.id, id))
    res.json({ message: "Action approved successfully" })
  } catch (error) {
    console.error("Error approving action:", error)
    res.status(500).json({ error: "Failed to approve action" })
  }
})

router.get("/get/:id", async (req, res) => {
  const { id } = req.params
  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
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
    console.error("Error getting action:", error)
    res.status(500).json({ error: "Failed to get action" })
  }
})

router.get("/scheduled/:agentId", async (req, res) => {
  const { agentId } = req.params
  if (!agentId) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const actions = await db.query.actionsTable.findMany({
      where: and(
        eq(actionsTable.agentId, agentId),
        isNotNull(actionsTable.postAt),
        eq(actionsTable.status, "scheduled"),
        gt(actionsTable.postAt, new Date())
      ),
    })
    // Filter for actions that have a postAt time in the future
    const scheduledActions = actions.filter(
      (action) => action.postAt && action.postAt > new Date()
    )
    res.json(scheduledActions)
  } catch (error) {
    console.error("Error getting scheduled actions:", error)
    res.status(500).json({ error: "Failed to get scheduled actions" })
  }
})

router.post("/cancel/:id", async (req, res) => {
  const { id } = req.params
  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const { postAt, status } = req.body
    const updateData: any = {
      postAt: null,
      status: "pending",
      updatedAt: new Date(),
    }
    await db.update(actionsTable).set(updateData).where(eq(actionsTable.id, id))
    res.json({ message: "Action cancelled successfully" })
  } catch (error) {
    console.error("Error cancelling action:", error)
    res.status(500).json({ error: "Failed to cancel action" })
  }
})

export default router
