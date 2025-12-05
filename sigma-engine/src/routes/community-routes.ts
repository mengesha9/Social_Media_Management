import logger from "@squib/logger"
import { Request, Response, Router } from "express"
import { communityEngagementService } from "../services/CommunityEngagementService"

const router = Router()

// Discover new posts from pro users
router.post("/discover-posts", async (req: Request, res: Response) => {
  try {
    const { platform } = req.body

    if (!platform || !["twitter", "linkedin"].includes(platform)) {
      return res.status(400).json({ error: "Invalid platform" })
    }

    await communityEngagementService.discoverCommunityPosts(platform)

    return res.status(200).json({
      success: true,
      message: `Discovered ${platform} posts for community engagement`,
    })
  } catch (error) {
    logger.error("Error discovering community posts", {
      error: error instanceof Error ? error.message : String(error),
      platform: req.body.platform,
    })
    return res.status(500).json({
      error: "Failed to discover community posts",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Schedule engagements for eligible agents
router.post("/schedule-engagements", async (req: Request, res: Response) => {
  try {
    const { platform } = req.body

    if (!platform || !["twitter", "linkedin"].includes(platform)) {
      return res.status(400).json({ error: "Invalid platform" })
    }

    await communityEngagementService.scheduleEngagements(platform)

    return res.status(200).json({
      success: true,
      message: `Scheduled ${platform} engagements`,
    })
  } catch (error) {
    logger.error("Error scheduling engagements", {
      error: error instanceof Error ? error.message : String(error),
      platform: req.body.platform,
    })
    return res.status(500).json({
      error: "Failed to schedule engagements",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Execute scheduled engagements that are due
router.post("/execute-engagements", async (req: Request, res: Response) => {
  try {
    const { platform } = req.body

    if (!platform || !["twitter", "linkedin"].includes(platform)) {
      return res.status(400).json({ error: "Invalid platform" })
    }

    await communityEngagementService.executeScheduledEngagements(platform)

    return res.status(200).json({
      success: true,
      message: `Executed ${platform} engagements`,
    })
  } catch (error) {
    logger.error("Error executing engagements", {
      error: error instanceof Error ? error.message : String(error),
      platform: req.body.platform,
    })
    return res.status(500).json({
      error: "Failed to execute engagements",
      details: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

export default router
