import { db, usersTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { Router } from "express"

const router = Router()

// get user by id
router.get("/get/:id", async (req, res) => {
  const { id } = req.params
  if (!id) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  try {
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, id),
      with: {
        agents: true,
        subscriptions: true,
        agentRuntimeSessions: true,
        ongoingAgentRuntimeSessions: true,
      },
    })
    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }
    res.json(user)
  } catch (error) {
    console.error("Error getting user:", error)
    res.status(500).json({ error: "Failed to get user" })
  }
})

export default router
