import { db, usersTable } from "@squib/db"
import { eq } from "drizzle-orm"
import { Router } from "express"
  import { verifyTwitterCredentials } from "../utils/twitterLoginAuthentication"

const router = Router()

/**
 * @swagger
 * /users/get/{id}:
 *   get:
 *     summary: Get a user by ID
 *     description: Retrieves a user's information including their agents, subscriptions, and runtime sessions
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The user's UUID
 *     responses:
 *       200:
 *         description: User found successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/User'
 *       400:
 *         description: Missing required fields
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Missing required fields
 *       404:
 *         description: User not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: User not found
 *       500:
 *         description: Server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Failed to get user
 */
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

router.post("/verify", async (req, res) => {
  const { username, password, email } = req.body

  if (!username || !password) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  const verified = await verifyTwitterCredentials(username, password, email)

  res.json(verified)
})



export default router
