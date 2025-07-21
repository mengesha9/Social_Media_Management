import express from "express"
import cors from "cors"
import { config } from "dotenv"
import actionsRouter from "./actions/actions-router"
import characterRouter from "./character/character-router"
import analyticsRouter from "./analytics/analytics-router"
import stripeRouter from "./stripe/stripe-router"
import crmRouter from "./crm/crm-router"
import calRouter from "./crm/cal/cal-router"
import welcomeRouter from "./routes/welcome"
import os from "os"
import { resumeLinkedInCharacterGeneration } from "./character/NEW_generation/generateCharacterFile"
import logger from "@squib/logger"

config({
  path: `../.env`,
})

export const ANTHROPIC_CHAR_KEY = process.env.ANTHROPIC_API_KEY!
export const ANTHROPIC_CRM_KEY = process.env.CRM_ANTHROPIC_KEY!
export const OPENAI_CHAR_KEY = process.env.OPENAI_API_KEY!

const app = express()
const port = 8081

// Apply CORS first
app.use(
  cors({
    origin: "*", // Allow all origins for development
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-USER-ID", "X-Express-Secret"],
  }),
)

app.use(express.json({ limit: "100mb" }))
app.use(express.urlencoded({ extended: true, limit: "100mb" }))

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    hostname: os.hostname(),
    networkInterfaces: os.networkInterfaces(),
  })
})

app.use((req, res, next) => {
  const apiKey = req.get("X-Express-Secret")

  // Debug logging for MBTI endpoint (removed)

  if (!apiKey || apiKey !== process.env.EXPRESS_SECRET) {
    // Log detailed information about unauthorized access attempts
    logger.warn("UNAUTHORIZED ACCESS ATTEMPT", {
      timestamp: new Date().toISOString(),
      ip: req.ip,
      method: req.method,
      path: req.path,
      userAgent: req.get("User-Agent"),
      origin: req.get("Origin"),
      referer: req.get("Referer"),
      host: req.get("Host"),
      requestId: req.get("X-Request-ID") || "unknown",
      headers: Object.keys(req.headers).join(", "),
      providedSecret: apiKey ? `${apiKey.substring(0, 10)}...` : "missing",
    })
    return res.status(403).json({ message: "Forbidden" })
  }

  next()
})

// Routes
app.use("/character", characterRouter)
app.use("/actions", actionsRouter)
app.use("/analytics", analyticsRouter)
app.use("/stripe", stripeRouter)
app.use("/crm", crmRouter)
app.use("/cal", calRouter)
app.use("/welcome", welcomeRouter)

// Resume LinkedIn character generation (called from sigma engine webhook)
app.post("/character/resume-linkedin-generation", async (req, res) => {
  try {
    const { userId, linkedinUrl, linkedinPosts, profileData } = req.body

    if (!userId || !linkedinUrl || !linkedinPosts || !Array.isArray(linkedinPosts)) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields: userId, linkedinUrl, linkedinPosts",
      })
    }

    const result = await resumeLinkedInCharacterGeneration(
      userId,
      linkedinUrl,
      linkedinPosts,
      profileData,
    )

    res.json(result)
  } catch (error) {
    logger.error("[Resume LinkedIn Generation API] Error:", error)
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    })
  }
})

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error("Error:", err)
  res.status(500).json({ error: "Internal Server Error" })
})

// Start the server
app.listen(port, "0.0.0.0", () => {
  logger.info(`Server is running on port ${port}`)
})

// Graceful shutdown
process.on("SIGTERM", async () => {
  logger.info("SIGTERM received, shutting down gracefully")
  process.exit(0)
})

process.on("SIGINT", async () => {
  logger.info("SIGINT received, shutting down gracefully")
  process.exit(0)
})
