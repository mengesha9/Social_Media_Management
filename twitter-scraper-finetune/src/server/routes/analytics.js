import express from "express"
import {
  submitAnalyticsJob,
  getAnalyticsStatus,
  getAnalyticsResults,
  cancelAnalyticsJob,
  submitRawAnalyticsJob,
} from "../controllers/analytics.js"

const router = express.Router()

// Analytics endpoints
router.post("/analyze", submitAnalyticsJob)
router.get("/analyze/:jobId", getAnalyticsStatus)
router.get("/analyze/:jobId/results", getAnalyticsResults)
router.delete("/analyze/:jobId", cancelAnalyticsJob)

// for analytics table
router.post("/analyze-raw", submitRawAnalyticsJob)

export default router
