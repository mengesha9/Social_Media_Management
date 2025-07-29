import { Router } from "express"
import { z } from "zod"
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
    
    console.log(`Generating daily report for agent ${agentId}`)
    
    const reportService = new DailyReportService(agentId)
    const report = await reportService.generateDailyReport()
    
    console.log(`Daily report generated successfully for agent ${agentId}`)
    
    res.json(report)
  } catch (error) {
    console.error("Error generating daily report:", error)
    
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