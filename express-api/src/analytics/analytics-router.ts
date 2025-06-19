import { Router } from "express"
import { agentMetricsTable, db } from "@squib/db"
import createAnalyticsPromises from "./getDailyAnalytics"

const router = Router()

router.post("/daily-analytics", async (_, res) => {
  const agents = await db.query.elizaAgentTable.findMany()

  if (agents.length === 0) {
    res.status(200).json({ message: "No agents found" })
    return
  }

  const getAnalytics = async () => {
    const analyticsPromises = agents.map(createAnalyticsPromises)
    const analytics = (await Promise.all(analyticsPromises)).filter(
      (item) => item !== null
    )

    await db
      .insert(agentMetricsTable)
      .values(analytics.map((item) => item.analytics))
  }

  getAnalytics()

  res.status(200).json({ message: "Analytics updating..." })
})

export default router
