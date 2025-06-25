import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import actionsRouter from "./actions/actions-router";
import usersRouter from "./users/users-router";
import characterRouter from "./character/character-router";
import analyticsRouter from "./analytics/analytics-router";
import stripeRouter from "./stripe/stripe-router";
import crmRouter from "./crm/crm-router";
import AutomaticTaskReminderService from "./crm/automatic-task-reminder-service";
import os from "os";

dotenv.config();

const app = express();
const port = parseInt(process.env.PORT || "8081", 10);

// Apply CORS first
app.use(
  cors({
    origin: "*", // Allow all origins for development
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: [
      "Content-Type",
      "Authorization",
      "X-USER-ID",
      "X-Express-Secret",
    ],
  })
);

app.use(express.json({ limit: "100mb" }));
app.use(express.urlencoded({ extended: true, limit: "100mb" }));

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    hostname: os.hostname(),
    networkInterfaces: os.networkInterfaces(),
  });
});

app.use((req, res, next) => {
  const apiKey = req.get("X-Express-Secret");

  if (!apiKey || apiKey !== process.env.EXPRESS_SECRET) {
    // Log detailed information about unauthorized access attempts
    console.warn({
      message: "UNAUTHORIZED ACCESS ATTEMPT",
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
    });
    return res.status(403).json({ message: "Forbidden" });
  }

  next();
});

// Routes
app.use("/character", characterRouter);
app.use("/actions", actionsRouter);
app.use("/analytics", analyticsRouter);
app.use("/users", usersRouter);
app.use("/stripe", stripeRouter);
app.use("/crm", crmRouter);

// Error handling middleware
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    console.error("Error:", err);
    res.status(500).json({ error: "Internal Server Error" });
  }
);

// Initialize and start automatic task reminder service
const automaticTaskService = new AutomaticTaskReminderService(
  parseInt(process.env.TASK_CHECK_INTERVAL_MINUTES || "5", 10),
  false // continuous mode
);

// Start the server
app.listen(port, "0.0.0.0", async () => {
  console.log(`Server is running on port ${port}`);

  // Start automatic task reminder service after server is running
  try {
    await automaticTaskService.start();
    console.log("✅ Automatic task reminder service started successfully");
  } catch (error) {
    console.error("❌ Failed to start automatic task reminder service:", error);
  }
});

// Graceful shutdown
process.on("SIGTERM", async () => {
  console.log("SIGTERM received, shutting down gracefully");
  // The AutomaticTaskReminderService has its own graceful shutdown handling
  process.exit(0);
});

process.on("SIGINT", async () => {
  console.log("SIGINT received, shutting down gracefully");
  // The AutomaticTaskReminderService has its own graceful shutdown handling
  process.exit(0);
});
