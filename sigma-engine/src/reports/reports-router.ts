import { Router } from "express"
import { z } from "zod"
import logger from "@squib/logger"
import { DailyReportService } from "./DailyReportService"

const router = Router()

const generateReportSchema = z.object({
  agentId: z.string().uuid()
})

// Middleware to check sigma secret
router.use((req, res, next) => {
  const sigmaSecret = req.headers["x-sigma-secret"]
  
  if (!sigmaSecret || sigmaSecret !== process.env.SIGMA_SECRET) {
    return res.status(401).json({ error: "Unauthorized" })
  }
  
  next()
})

router.post("/daily/generate", async (req, res) => {
  try {
    const { agentId } = generateReportSchema.parse(req.body)
    
    logger.info("Generating daily report", {
      context: "reports-router.generate",
      agentId,
      timestamp: new Date().toISOString()
    })
    
    const reportService = new DailyReportService(agentId)
    const report = await reportService.generateDailyReport()
    
    logger.info("Daily report generated successfully", {
      context: "reports-router.generate",
      agentId,
      timestamp: new Date().toISOString()
    })
    
    res.json(report)
  } catch (error) {
    const agentId = req.body?.agentId || "unknown"
    logger.error("Error generating daily report", {
      context: "reports-router.generate",
      agentId,
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      timestamp: new Date().toISOString()
    })
    
    if (error instanceof z.ZodError) {
      return res.status(400).json({ 
        error: "Invalid request", 
        details: error.errors 
      })
    }
    
    res.status(500).json({ 
      error: "Failed to generate daily report",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})

export default router