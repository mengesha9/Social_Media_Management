import { agentsTable, db, eq, usersTable } from "@squib/db"
import { setLLMObserver } from "@squib/llm"
import logger from "@squib/logger"
import initPromptLayerController from "@squib/promptlayer-controller"
import { createExpressMiddleware } from "@trpc/server/adapters/express"
import cors from "cors"
import { config } from "dotenv"
import express from "express"
import os from "os"
// DEPRECATED: Old Express routers - migrated to tRPC
// Most routes are commented out in the router files, but imports kept for non-scheduling routes
import actionsRouter from "./actions/actions-router"
// import calendarRouter from "./actions/calendar-router" // All routes commented out - fully migrated
import { startClassificationBackfillJob } from "./actions/classification-backfill"
import adminRouter from "./admin/admin-router"
// DEPRECATED: Old Express router - migrated to tRPC (except /twitter-analytics endpoint)
import analyticsRouter from "./analytics/analytics-router"
import { startCadenceRefreshJob } from "./analytics/cadence-refresh-job"
import characterRouter from "./character/character-router"
import communityRouter from "./community/community-router"
import crmRouter from "./crm/crm-router"
import growthRouter from "./growth/growth-router"
import imageRouter from "./images/images-router"
import linkedinRouter from "./linkedin/linkedin-router"
import notificationsRouter from "./notifications/notifications-router"
// DEPRECATED: Old Express router - migrated to tRPC
// import referralRouter from "./referrals/referral-router"
import { startSMSTimeoutJob } from "./jobs/sms-timeout-job"
import retentionRouter from "./retention/retention-router-improved"
import reviewRouter from "./review/review-router"
import { internalRouter } from "./routes/internal"
import welcomeRouter from "./routes/welcome"
import slackConnectRouter from "./slack-connect/slack-connect-router"
import stripeRouter from "./stripe/stripe-router"
import { createContext } from "./trpc/context"
import { appRouter } from "./trpc/router"
import { twilioWebhookRouter } from "./webhooks/twilio-webhook"

config({
  path: `../.env`,
})

export const ANTHROPIC_CHAR_KEY = process.env.ANTHROPIC_API_KEY!
export const ANTHROPIC_CRM_KEY = process.env.CRM_ANTHROPIC_KEY!
export const OPENAI_CHAR_KEY = process.env.OPENAI_API_KEY!

const app = express()
const port = 8081

// Apply CORS first - matching agent-api configuration
const allowedOrigins = [
  "http://agents.localhost.com:3000",
  "http://agents.localhost.com:8080",
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "http://localhost:3005",
  "http://localhost:8080",
  "http://localhost:8081",
  "http://eliza:3000",
  "http://sigma-engine:3000",
  "https://www.heysquib.com",
  "https://squib.vercel.app",
  "https://squib-git-dev-setup-squib.vercel.app",
  "https://api.heysquib.com",
  "https://squib-git-env-config-squib.vercel.app",
  "https://squib-git-main-squib.vercel.app",
  "https://dev.heysquib.com",
  "https://heysquib.com",
  "https://app.heysquib.com",
  "https://preview.heysquib.com",
]

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (like mobile apps or curl)
      if (!origin) return callback(null, true)

      // Check exact match or wildcard Vercel domains
      if (allowedOrigins.includes(origin) || origin.endsWith(".vercel.app")) {
        return callback(null, true)
      }

      callback(new Error("Not allowed by CORS"))
    },
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: [
      "X-Agent-ID",
      "Content-Type",
      "Authorization",
      "Accept",
      "Origin",
      "Stripe-Signature",
      "X-Cal-Signature-256",
      "X-Express-Secret",
      "X-Sigma-Secret",
      "X-USER-ID",
    ],
    credentials: true,
    exposedHeaders: ["Content-Length", "Content-Type"],
    maxAge: 86400, // 24 hours
  }),
)

app.use(express.json({ limit: "100mb" }))
app.use(express.urlencoded({ extended: true, limit: "100mb" }))

// Mount tRPC endpoint (BEFORE the X-Express-Secret middleware)
app.use(
  "/trpc",
  createExpressMiddleware({
    router: appRouter,
    createContext,
  }),
)

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    hostname: os.hostname(),
    networkInterfaces: os.networkInterfaces(),
  })
})

app.use("/webhooks", twilioWebhookRouter)
app.use("/internal", internalRouter)

app.use((req, res, next) => {
  // DEPRECATED: /referrals/validate was migrated to tRPC (trpc.referral.validateReferralCode)
  // const publicEndpoints = ["/referrals/validate"]
  // const isPublicEndpoint = publicEndpoints.some((endpoint) => req.path === endpoint)
  // if (isPublicEndpoint) {
  //   return next()
  // }

  const apiKey = req.get("X-Express-Secret")

  // Log all requests to /stripe endpoints for debugging
  if (req.path.startsWith("/stripe")) {
    logger.info("STRIPE WEBHOOK REQUEST", {
      timestamp: new Date().toISOString(),
      method: req.method,
      path: req.path,
      hasSecret: !!apiKey,
      secretMatch: apiKey === process.env.EXPRESS_SECRET,
      expectedSecret: process.env.EXPRESS_SECRET
        ? `${process.env.EXPRESS_SECRET.substring(0, 10)}...`
        : "NOT SET",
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
// DEPRECATED: Calendar routes migrated to tRPC (see express-api/src/trpc/routers/calendar-router.ts)
// Scheduling-related routes are commented out in calendar-router.ts
// app.use("/calendar", calendarRouter)
app.use("/analytics", analyticsRouter)
app.use("/stripe", stripeRouter)
app.use("/crm", crmRouter)
app.use("/slack-connect", slackConnectRouter)
app.use("/welcome", welcomeRouter)
app.use("/retention", retentionRouter)
app.use("/notifications", notificationsRouter)
app.use("/admin", adminRouter)
app.use("/community", communityRouter)
app.use("/images", imageRouter)
app.use("/linkedin", linkedinRouter)
app.use("/review", reviewRouter)
app.use("/growth", growthRouter)
// DEPRECATED: Old Express router - migrated to tRPC
// app.use("/referrals", referralRouter)
// app.use("/reports", dailyReportsRouter) - DISABLED

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error("Error:", err)
  res.status(500).json({ error: "Internal Server Error" })
})

// Start the server
app.listen(port, "0.0.0.0", () => {
  logger.info(`Server is running on port ${port}`)

  startCadenceRefreshJob()
  startClassificationBackfillJob()
  startSMSTimeoutJob()

  try {
    if (process.env.PROMPTLAYER_API_KEY) {
      const resolveContext = async ({ userId, agentId }: { userId?: string; agentId?: string }) => {
        try {
          const user = userId
            ? await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) })
            : null
          const agent = agentId
            ? await db.query.agentsTable.findFirst({ where: eq(agentsTable.id, agentId) })
            : null

          // Backfill user from agent if missing
          let resolvedUser = user
          if (!resolvedUser && agent && (agent as any).userId) {
            resolvedUser = await db.query.usersTable.findFirst({
              where: eq(usersTable.id, (agent as any).userId),
            })
          }

          // If platform not on agent and only userId is provided, derive from the user's latest agent
          let platform = (agent as any)?.client as string | undefined
          let derivedAgent: any | null = null
          if (!platform && (resolvedUser as any)?.id && !agent) {
            derivedAgent = await db.query.agentsTable.findFirst({
              where: eq(agentsTable.userId, (resolvedUser as any).id),
            })
            platform = (derivedAgent as any)?.client
          }

          const agentObj = agent
            ? {
                id: (agent as any).id,
                createdAt: (agent as any).createdAt?.toISOString?.(),
                platform: platform,
              }
            : derivedAgent
              ? {
                  id: (derivedAgent as any).id,
                  createdAt: (derivedAgent as any).createdAt?.toISOString?.(),
                  platform: platform,
                }
              : undefined

          return {
            user: resolvedUser
              ? {
                  id: (resolvedUser as any).id,
                  name: (resolvedUser as any).name ?? undefined,
                  email: (resolvedUser as any).email ?? undefined,
                }
              : undefined,
            agent: agentObj as any,
          }
        } catch {
          return { user: undefined, agent: undefined }
        }
      }
      const plObserver = initPromptLayerController({
        apiKey: process.env.PROMPTLAYER_API_KEY!,
        resolveContext,
        defaultTags: [
          "surface:social",
          process.env.SIGMA_ENVIRONMENT || process.env.NODE_ENV || "dev",
        ],
      })
      setLLMObserver(plObserver as any)
      logger.info("PromptLayer observer registered (express-api)")
    }
  } catch (err) {
    logger.warn("Failed to register PromptLayer observer (express-api)", err)
  }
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
