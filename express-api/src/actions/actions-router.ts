import { actionsTable, db, eq, InferSelectModel } from "@squib/db"
import { Router } from "express"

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
    res.json({ message: "Action approved successfully" })
  } catch (error) {
    console.error("Error approving action:", error)
    res.status(500).json({ error: "Failed to approve action" })
  }
})

router.put("/status/:id", async (req, res) => {
  const { id } = req.params
  console.log("Scheduling action", id)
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
    console.error("Error updating action status:", error)
    res.status(500).json({ error: "Failed to update action status" })
  }
})

export default router
