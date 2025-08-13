import express from "express"
import cors from "cors"
import { config } from "dotenv"
import actionsRouter from "./actions/actions-router"
import characterRouter from "./character/character-router"
import analyticsRouter from "./analytics/analytics-router"
import stripeRouter from "./stripe/stripe-router"
import crmRouter from "./crm/crm-router"
import calRouter from "./crm/cal/cal-router"
import slackConnectRouter from "./slack-connect/slack-connect-router"
import welcomeRouter from "./routes/welcome"
import retentionRouter from "./retention/retention-router-improved"
import notificationsRouter from "./notifications/notifications-router"
import adminRouter from "./admin/admin-router"
import communityRouter from "./community/community-router"
// import dailyReportsRouter from "./reports/daily-reports-router" - DISABLED
import os from "os"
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

  // Log all requests to /stripe endpoints for debugging
  if (req.path.startsWith("/stripe")) {
    logger.info("STRIPE WEBHOOK REQUEST", {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      hasSecret: !!apiKey,
      secretMatch: apiKey === process.env.EXPRESS_SECRET,
      expectedSecret: process.env.EXPRESS_SECRET ? `${process.env.EXPRESS_SECRET.substring(0, 10)}...` : "NOT SET",
      providedSecret: apiKey ? `${apiKey.substring(0, 10)}...` : "missing",
    })
  }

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
app.use("/crm/cal", calRouter)
app.use("/slack-connect", slackConnectRouter)
app.use("/welcome", welcomeRouter)
app.use("/retention", retentionRouter)
app.use("/notifications", notificationsRouter)
app.use("/admin", adminRouter)
app.use("/community", communityRouter)
// app.use("/reports", dailyReportsRouter) - DISABLED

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
