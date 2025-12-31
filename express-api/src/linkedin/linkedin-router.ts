import logger from "@squib/logger"
import { Router } from "express"
import { LinkedInScraperService } from "./linkedin-scraper-service"

const linkedinRouter = Router()
const scraperService = new LinkedInScraperService()

// Health check endpoint
linkedinRouter.get("/health", (req, res) => {
  res.json({ status: "ok", service: "linkedin-scraper" })
})

// Scheduled endpoint - called by the Go scheduler every hour
linkedinRouter.post("/scheduled-scrapes", async (req, res) => {
  try {
    logger.info("[linkedin-router] Scheduled LinkedIn scrape check started")

    const result = await scraperService.processScheduledScrapes()

    logger.info("[linkedin-router] Scheduled LinkedIn scrape check completed", result)

    res.json({
      success: true,
      ...result,
    })
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error)
    logger.error("[linkedin-router] Scheduled scrape check failed", { error: errorMessage })
    res.status(500).json({
      success: false,
      error: errorMessage,
    })
  }
})

export default linkedinRouter
