import { Router, Request, Response } from "express"
import { 
  updateUserTrialAvailability, 
  grantPromotionalAccess, 
  endPromotionalAccess 
} from "./updateUserTrialAvailability"
import logger from "@squib/logger"

const adminRouter = Router()

// Middleware to check admin authorization
// TODO: Implement proper admin authentication
const checkAdminAuth = (req: Request, res: Response, next: Function) => {
  // For now, check for a specific admin header
  // In production, this should use proper authentication
  const adminKey = req.headers["x-admin-key"]
  
  if (adminKey !== process.env.ADMIN_API_KEY) {
    logger.warn(`[Admin] Unauthorized admin access attempt from ${req.ip}`)
    return res.status(401).json({ error: "Unauthorized" })
  }
  
  next()
}

// Apply admin auth to all routes
adminRouter.use(checkAdminAuth)

/**
 * Update user's trial availability
 * POST /admin/users/:userId/trial-availability
 * Body: { trialAvailability: boolean }
 */
adminRouter.post("/users/:userId/trial-availability", async (req: Request, res: Response) => {
  const { userId } = req.params
  const { trialAvailability } = req.body
  
  if (typeof trialAvailability !== "boolean") {
    return res.status(400).json({ error: "trialAvailability must be a boolean" })
  }
  
  const result = await updateUserTrialAvailability(userId, trialAvailability)
  
  if (!result.success) {
    return res.status(400).json({ error: result.error })
  }
  
  return res.json(result.data)
})

/**
 * Grant promotional access to a user
 * POST /admin/users/:userId/promotional-access
 * Body: { plan: "standard" | "pro", durationDays?: number }
 */
adminRouter.post("/users/:userId/promotional-access", async (req: Request, res: Response) => {
  const { userId } = req.params
  const { plan, durationDays } = req.body
  
  if (!["standard", "pro"].includes(plan)) {
    return res.status(400).json({ error: "plan must be 'standard' or 'pro'" })
  }
  
  if (durationDays && typeof durationDays !== "number") {
    return res.status(400).json({ error: "durationDays must be a number" })
  }
  
  const result = await grantPromotionalAccess(userId, plan, durationDays)
  
  if (!result.success) {
    return res.status(400).json({ error: result.error })
  }
  
  return res.json(result.data)
})

/**
 * End promotional access for a user
 * DELETE /admin/users/:userId/promotional-access
 */
adminRouter.delete("/users/:userId/promotional-access", async (req: Request, res: Response) => {
  const { userId } = req.params
  
  const result = await endPromotionalAccess(userId)
  
  if (!result.success) {
    return res.status(400).json({ error: result.error })
  }
  
  return res.json(result.data)
})

export default adminRouter