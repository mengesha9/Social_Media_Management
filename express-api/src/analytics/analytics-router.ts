import { agentClientEnum, agentsTable, db, eq, TwitterCredentials } from "@squib/db"
import { Router } from "express"
import updateFollowerCounts from "./updateFollowerCounts"

const router = Router()

// runs every 6 hours
router.post("/twitter-analytics", async (_, res) => {
  // get all agents with twitter client
  const agents = (await db.query.agentsTable.findMany({
    where: eq(agentsTable.client, "twitter"),
    with: {
      credentials: true,
    },
  })) as any[]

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

// DEPRECATED: Migrated to tRPC (trpc.analytics.getCadence.query)
// See express-api/src/trpc/routers/analytics-router.ts
// router.get("/cadence/:agentId", async (req, res) => {
//   const { agentId } = req.params
//   const platform = String(req.query.platform ?? "").toLowerCase()

//   if (!agentId) {
//     return res.status(400).json({ message: "agentId is required" })
//   }

//   if (!isValidPlatform(platform)) {
//     return res.status(400).json({ message: "platform must be twitter, linkedin, or reddit" })
//   }

//   try {
//     const snapshot = await getLatestCadenceSnapshot(agentId, platform)
//     if (!snapshot) {
//       return res.status(404).json({ message: "No cadence snapshot available" })
//     }

//     res.json({ snapshot })
//   } catch (error) {
//     logger.error("Failed to fetch cadence snapshot", { agentId, platform, error })
//     res.status(500).json({ message: "Unable to fetch cadence snapshot" })
//   }
// })

// DEPRECATED: Migrated to tRPC (trpc.analytics.recomputeCadence.mutate)
// See express-api/src/trpc/routers/analytics-router.ts
// router.post("/cadence/:agentId/recompute", async (req, res) => {
//   const { agentId } = req.params
//   const platform = String(req.body.platform ?? req.query.platform ?? "").toLowerCase()
//   const lookbackDaysInput = req.body.lookbackDays ?? req.query.lookbackDays

//   if (!agentId) {
//     return res.status(400).json({ message: "agentId is required" })
//   }

//   if (!isValidPlatform(platform)) {
//     return res.status(400).json({ message: "platform must be twitter, linkedin, or reddit" })
//   }

//   const lookbackDays = lookbackDaysInput ? Number(lookbackDaysInput) : undefined
//   if (lookbackDays !== undefined && (Number.isNaN(lookbackDays) || lookbackDays <= 0)) {
//     return res.status(400).json({ message: "lookbackDays must be a positive number" })
//   }

//   try {
//     const result = await recomputeCadenceSnapshot(agentId, platform, { lookbackDays })
//     res.json({
//       snapshot: result.snapshot,
//       sampleSize: result.sampleSize,
//       confidenceScore: result.confidenceScore,
//     })
//   } catch (error) {
//     logger.error("Failed to recompute cadence snapshot", { agentId, platform, error })
//     res.status(500).json({ message: "Unable to recompute cadence snapshot" })
//   }
// })

function isValidPlatform(value: string): value is (typeof agentClientEnum.enumValues)[number] {
  return (agentClientEnum.enumValues as readonly string[]).includes(value)
}

export default router
