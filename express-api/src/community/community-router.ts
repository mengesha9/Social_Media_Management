import { Router } from "express"
import { processCommunityEngagement } from "./processCommunityEngagement"

const router = Router()

// Process community engagement (called by scheduler)
router.post("/process-engagement", processCommunityEngagement)

export default router
