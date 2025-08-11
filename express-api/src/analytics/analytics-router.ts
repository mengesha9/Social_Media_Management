import { agentsTable, db, eq, TwitterCredentials } from "@squib/db"
import { Router } from "express"
import updateFollowerCounts from "./updateFollowerCounts"

const router = Router()

// runs every 6 hours
router.post("/twitter-analytics", async (_, res) => {
  // get all agents with twitter client
  const agents = await db.query.agentsTable.findMany({
    where: eq(agentsTable.client, "twitter"),
    with: {
      credentials: true,
    },
  }) as any[]

  const filteredAgents = agents.filter(
    (agent) => agent.credentials?.data.client === "twitter" && agent.credentials?.data.username,
  )

  const followerCountParams = filteredAgents.map((agent) => ({
    credentialsId: agent.credentials!.id,
    username: (agent.credentials!.data as TwitterCredentials).username,
  }))

  updateFollowerCounts(followerCountParams)

  res.status(200).json({ message: "Twitter analytics updating..." })
})

export default router
