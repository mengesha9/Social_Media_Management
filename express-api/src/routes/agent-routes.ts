import { agentsTable, db } from "@squib/db"
import { eq } from "drizzle-orm"
import { Router } from "express"

const router = Router()

/**
 * @swagger
 * /agents/get/{id}:
 *   get:
 *     summary: Get an agent by ID
 *     description: Retrieves a single agent with all its related data including character, auth, background data, and behavior limits
 *     tags: [Agents]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *         description: The ID of the agent to retrieve
 *     responses:
 *       200:
 *         description: Agent found successfully
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/Agent'
 *       404:
 *         description: Agent not found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Agent not found
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: Internal server error
 */
router.get("/get/:id", async (req, res) => {
  const { id } = req.params

  try {
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, id),
      with: {
        character: true,
        auth: true,
        backgroundData: true,
        agentBehaviorLimits: true,
      },
    })
    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }
    res.json(agent)
  } catch (error) {
    console.error(error)
    res.status(500).json({ error: "Internal server error" })
  }
})

export default router
