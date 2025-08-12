import { Router } from "express"
import { z } from "zod"
import { db, dailyReportsTable, memoriesTable, agentsTable } from "@squib/db"
import { and, eq, desc, gte, lte, sql } from "drizzle-orm"
import axios from "axios"
import logger from "@squib/logger"

const router = Router()

const generateDailyReportSchema = z.object({
  agentId: z.string().uuid(),
  forceRegenerate: z.boolean().optional().default(false)
})

router.post("/generate", async (req, res) => {
  try {
    const { agentId, forceRegenerate } = generateDailyReportSchema.parse(req.body)
    
    // Check if report already exists for today
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    
    const existingReport = await db
      .select()
      .from(dailyReportsTable)
      .where(
        and(
          eq(dailyReportsTable.agentId, agentId),
          gte(dailyReportsTable.reportDate, today),
          lte(dailyReportsTable.reportDate, tomorrow)
        )
      )
      .limit(1)
    
    if (existingReport.length > 0 && !forceRegenerate) {
      return res.status(200).json({
        message: "Daily report already exists",
        report: existingReport[0]
      })
    }
    
    // If force regenerating, delete the existing report first
    if (existingReport.length > 0 && forceRegenerate) {
      logger.info("Deleting existing report to regenerate", {
        context: "daily-reports-router",
        agentId
      })
      await db
        .delete(dailyReportsTable)
        .where(eq(dailyReportsTable.id, existingReport[0].id))
    }
    
    // Verify agent exists
    const agent = await db
      .select()
      .from(agentsTable)
      .where(eq(agentsTable.id, agentId))
      .limit(1)
    
    if (agent.length === 0) {
      return res.status(404).json({ error: "Agent not found" })
    }
    
    const startTime = Date.now()
    
    // Call sigma-engine to generate the report
    const sigmaUrl = process.env.SIGMA_URL || "http://sigma-engine:3000"
    const sigmaSecret = process.env.SIGMA_SECRET
    
    if (!sigmaSecret) {
      throw new Error("SIGMA_SECRET not configured")
    }
    
    const response = await axios.post(
      `${sigmaUrl}/reports/daily/generate`,
      { agentId },
      {
        headers: {
          "X-Sigma-Secret": sigmaSecret,
          "Content-Type": "application/json"
        }
      }
    )
    
    const generationDuration = Date.now() - startTime
    
    // Store the report
    const newReport = await db
      .insert(dailyReportsTable)
      .values({
        agentId,
        reportDate: today,
        culturalReport: response.data.culturalReport,
        feedReport: response.data.feedReport,
        sentimentReport: response.data.sentimentReport,
        selectedTweetIds: response.data.selectedTweetIds,
        totalTweetsAnalyzed: response.data.totalTweetsAnalyzed,
        generationDuration
      })
      .returning()
    
    res.status(201).json({
      message: "Daily report generated successfully",
      report: newReport[0]
    })
  } catch (error) {
    logger.error("Error generating daily report", {
      context: "daily-reports-router",
      endpoint: "/generate",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
    res.status(500).json({
      error: "Failed to generate daily report",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})

// Get daily reports for an agent
router.get("/agent/:agentId", async (req, res) => {
  try {
    const { agentId } = req.params
    const { limit = 7 } = req.query
    
    // Check if table exists
    try {
      const reports = await db
        .select()
        .from(dailyReportsTable)
        .where(eq(dailyReportsTable.agentId, agentId))
        .orderBy(desc(dailyReportsTable.reportDate))
        .limit(Number(limit))
      
      res.json({ reports })
    } catch (error: any) {
      if (error.message?.includes("does not exist") || error.message?.includes("no such table")) {
        return res.json({ reports: [] }) // Return empty array if table doesn't exist
      }
      throw error
    }
  } catch (error) {
    logger.error("Error fetching daily reports", {
      context: "daily-reports-router",
      endpoint: "/agent/:agentId",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
    res.status(500).json({
      error: "Failed to fetch daily reports",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})

// Get latest report for an agent
router.get("/agent/:agentId/latest", async (req, res) => {
  try {
    const { agentId } = req.params
    
    // Check if table exists
    try {
      const report = await db
        .select()
        .from(dailyReportsTable)
        .where(eq(dailyReportsTable.agentId, agentId))
        .orderBy(desc(dailyReportsTable.reportDate))
        .limit(1)
      
      // Return 200 with null report instead of 404 to avoid browser console errors
      res.json({ 
        report: report.length > 0 ? report[0] : null 
      })
    } catch (error: any) {
      if (error.message?.includes("does not exist") || error.message?.includes("no such table") || error.code === "42P01") {
        return res.json({ report: null }) // Return null if table doesn't exist
      }
      throw error
    }
  } catch (error) {
    logger.error("Error fetching latest report", {
      context: "daily-reports-router",
      endpoint: "/agent/:agentId/latest",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
    res.status(500).json({
      error: "Failed to fetch latest report",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})

// Generate reports for all active agents (called by scheduler)
router.post("/generate-all", async (req, res) => {
  try {
    const { forceRegenerate = false } = req.body
    logger.info("Starting daily report generation for all active agents", {
      context: "daily-reports-router",
      forceRegenerate
    })
    
    // First check if the daily_reports table exists
    try {
      await db.select().from(dailyReportsTable).limit(1)
    } catch (tableError: any) {
      logger.error("Daily reports table not found. Please run migrations", {
        context: "daily-reports-router",
        error: tableError.message
      })
      return res.status(503).json({
        error: "Daily reports feature not available",
        details: "Database migration pending. Please run: supabase db push"
      })
    }
    
    // Simple concurrency check using a lock file approach
    // For now, we'll skip this since cache table doesn't exist
    // TODO: Implement proper locking mechanism
    
    // Get all running agents (there is no "active" status - agents are either stopped, running, or starting)
    const activeAgents = await db
      .select({
        id: agentsTable.id,
        name: agentsTable.name,
        isDraft: agentsTable.isDraft
      })
      .from(agentsTable)
      .where(
        and(
          eq(agentsTable.status, "running"),
          eq(agentsTable.isDraft, false)
        )
      )
    
    logger.info("Found active agents for report generation", {
      context: "daily-reports-router",
      count: activeAgents.length
    })
    
    const results = {
      successful: [] as string[],
      failed: [] as { agentId: string; error: string }[],
      skipped: [] as string[]
    }
    
    // Process agents in parallel with a limit
    const batchSize = 5
    for (let i = 0; i < activeAgents.length; i += batchSize) {
      const batch = activeAgents.slice(i, i + batchSize)
      
      await Promise.all(
        batch.map(async (agent) => {
          try {
            // Check if report already exists for today
            const today = new Date()
            today.setHours(0, 0, 0, 0)
            const tomorrow = new Date(today)
            tomorrow.setDate(tomorrow.getDate() + 1)
            
            const existingReport = await db
              .select()
              .from(dailyReportsTable)
              .where(
                and(
                  eq(dailyReportsTable.agentId, agent.id),
                  gte(dailyReportsTable.reportDate, today),
                  lte(dailyReportsTable.reportDate, tomorrow)
                )
              )
              .limit(1)
            
            if (existingReport.length > 0 && !forceRegenerate) {
              logger.info("Report already exists for agent", {
                context: "daily-reports-router",
                agentName: agent.name,
                agentId: agent.id
              })
              results.skipped.push(agent.id)
              return
            }
            
            // If force regenerating, delete the existing report first
            if (existingReport.length > 0 && forceRegenerate) {
              logger.info("Deleting existing report for agent to regenerate", {
                context: "daily-reports-router",
                agentName: agent.name,
                agentId: agent.id
              })
              await db
                .delete(dailyReportsTable)
                .where(eq(dailyReportsTable.id, existingReport[0].id))
            }
            
            // Generate report
            const sigmaUrl = process.env.SIGMA_URL || "http://sigma-engine:3000"
            const sigmaSecret = process.env.SIGMA_SECRET
            
            const startTime = Date.now()
            const response = await axios.post(
              `${sigmaUrl}/reports/daily/generate`,
              { agentId: agent.id, forceRegenerate },
              {
                headers: {
                  "X-Sigma-Secret": sigmaSecret,
                  "Content-Type": "application/json"
                },
                timeout: 300000 // 5 minute timeout per agent
              }
            )
            const generationDuration = Date.now() - startTime
            
            // Store the report
            await db
              .insert(dailyReportsTable)
              .values({
                agentId: agent.id,
                reportDate: today,
                culturalReport: response.data.culturalReport,
                feedReport: response.data.feedReport,
                sentimentReport: response.data.sentimentReport,
                selectedTweetIds: response.data.selectedTweetIds,
                totalTweetsAnalyzed: response.data.totalTweetsAnalyzed,
                generationDuration
              })
            
            logger.info("Successfully generated report for agent", {
              context: "daily-reports-router",
              agentName: agent.name,
              agentId: agent.id,
              generationDuration
            })
            results.successful.push(agent.id)
          } catch (error) {
            logger.error("Failed to generate report for agent", {
              context: "daily-reports-router",
              agentId: agent.id,
              error: error instanceof Error ? error.message : String(error),
              stack: error instanceof Error ? error.stack : undefined
            })
            results.failed.push({
              agentId: agent.id,
              error: error instanceof Error ? error.message : "Unknown error"
            })
          }
        })
      )
    }
    
    
    res.json({
      message: "Daily report generation completed",
      results,
      summary: {
        total: activeAgents.length,
        successful: results.successful.length,
        failed: results.failed.length,
        skipped: results.skipped.length
      }
    })
  } catch (error) {
    logger.error("Error in generate-all endpoint", {
      context: "daily-reports-router",
      endpoint: "/generate-all",
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined
    })
    
    
    res.status(500).json({
      error: "Failed to generate daily reports",
      details: error instanceof Error ? error.message : "Unknown error"
    })
  }
})

export default router