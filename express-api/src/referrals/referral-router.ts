import { Router } from "express"
import {
  exportReferralsAdmin,
  getAllReferralsAdmin,
  getReferralCode,
  getReferralDiscountHandler,
  getReferralStatsHandler,
  getReferralsList,
  getTiersHandler,
  syncRewardsAdmin,
  trackAgentCreatedMilestone,
  trackOnboardingCompletedMilestone,
  trackReferral,
  trackVerifiedMilestone,
  triggerActivationCheckAdmin,
  updateReferralAdmin,
  updateRewardAdmin,
  validateReferralCode,
} from "./referral-handlers"

const referralRouter = Router()

// Public/User endpoints
referralRouter.get("/code", getReferralCode)
referralRouter.get("/stats", getReferralStatsHandler)
referralRouter.get("/list", getReferralsList)
referralRouter.get("/tiers", getTiersHandler)
referralRouter.get("/discount", getReferralDiscountHandler)
referralRouter.post("/track", trackReferral)
referralRouter.post("/validate", validateReferralCode)

// Milestone tracking endpoints
referralRouter.post("/milestone/verified", trackVerifiedMilestone)
referralRouter.post("/milestone/agent-created", trackAgentCreatedMilestone)
referralRouter.post("/milestone/onboarding-completed", trackOnboardingCompletedMilestone)

// Admin endpoints
referralRouter.get("/admin/all", getAllReferralsAdmin)
referralRouter.get("/admin/export", exportReferralsAdmin)
referralRouter.patch("/admin/:id", updateReferralAdmin)
referralRouter.patch("/admin/rewards/:id", updateRewardAdmin)
referralRouter.post("/admin/trigger-activation/:userId", triggerActivationCheckAdmin)
referralRouter.post("/admin/sync-rewards/:referrerId", syncRewardsAdmin)

export default referralRouter
