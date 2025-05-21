import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import agentsRouter from "./routes/agent-routes"
import stripeRouter from "./routes/stripe-routes"
import actionsRouter from "./routes/actions-routes"
import usersRouter from "./users/users-routes"
import analyticsRouter from "./analytics/analytics-routes"
import scraperRouter from "./routes/scrape-routes"
import os from "os"
import swaggerUi from "swagger-ui-express"
import { swaggerSpec } from "./swagger"

dotenv.config()

const app = express()
const port = parseInt(process.env.PORT || "8081", 10)

// Enhanced CORS configuration
app.use(
  cors({
    origin: "*", // Allow all origins for development
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization", "X-USER-ID"],
    exposedHeaders: ["X-USER-ID"]
  })
)

// Body parser middleware with increased limit
app.use(express.json({ limit: "50mb" }))

// Header debugging middleware
app.use((req, res, next) => {
  console.log('Headers received:', req.headers);
  next();
});

// Swagger UI setup
app.get("/api-docs/swagger.json", (req, res) => {
  res.setHeader("Content-Type", "application/json")
  res.json(swaggerSpec)
})

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    swaggerOptions: {
      url: "/api-docs/swagger.json",
    },
  })
)

// Routes
app.use("/stripe", stripeRouter)
app.use("/actions", actionsRouter)
app.use("/agents", agentsRouter)
app.use("/analytics", analyticsRouter)
app.use("/users", usersRouter)
app.use("/scrape", scraperRouter)

// Health check route
app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    hostname: os.hostname(),
    networkInterfaces: os.networkInterfaces(),
  })
})

// Error handling middleware
app.use(
  (
    err: any,
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) => {
    console.error("Error:", err)
    res.status(500).json({ error: "Internal Server Error" })
  }
)

// Start the server
const server = app.listen(port, "0.0.0.0", () => {
  const address = server.address()
  if (typeof address === "string") {
    console.log(`Server is running at ${address}`)
  } else if (address) {
    console.log(
      `Server is running at http://${address.address}:${address.port}`
    )
  }
  console.log(`Server is listening on all network interfaces (0.0.0.0)`)
  console.log(`Environment: ${process.env.NODE_ENV || "development"}`)
})
