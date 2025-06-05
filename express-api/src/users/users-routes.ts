import { db, usersTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { Router } from "express"
import { verifyTwitterCredentials } from "../utils/twitterLoginAuthentication"

const router = Router()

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
        agentRuntimeSessions: true,
        ongoingAgentRuntimeSessions: true,
      },
    })
    if (!user) {
      console.log("User not found. Object: ", user)
      return res.status(404).json({ error: "User not found" })
    }
    res.json(user)
  } catch (error) {
    console.error("Error getting user:", error)
    res.status(500).json({ error: "Failed to get user" })
  }
})

// Method 1: Using secure middleware (recommended)
router.post("/verify", async (req: any, res) => {
  try {
    // Get raw form data
    const { username, email, password } = req.body

    if (!username || !email || !password) {
      return res.status(400).json({
        error: "Missing required fields",
        message: "Username, email, and password are required",
      })
    }

    console.log(`📧 Processing Twitter verification for: ${username}`)
    console.log(`🔐 Password: Plain text`)

    const verified = await verifyTwitterCredentials(username, password, email)

    res.json(verified)
  } catch (error) {
    console.error("Error verifying Twitter credentials:", error)
    res.status(500).json({
      error: "Twitter verification failed",
      message: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

export default router
