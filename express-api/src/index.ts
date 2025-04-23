import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import agentsRouter from "./routes/agent-routes"
import stripeRouter from "./routes/stripe-routes"
import actionsRouter from "./routes/actions-routes"

dotenv.config()

const app = express()
const port = parseInt(process.env.PORT || "8081", 10)

// Enhanced CORS configuration
app.use(
  cors({
    origin: "*", // Allow all origins for development
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
)

// Body parser middleware
app.use(express.json())

// Request logging middleware
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`)
  next()
})

// Routes
app.use("/stripe", stripeRouter)
app.use("/actions", actionsRouter)
app.use("/agents", agentsRouter)

// Health check route
app.get("/health", (req, res) => {
  res.json({ status: "ok" })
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

app.listen(port, "0.0.0.0", () => {
  console.log(`Server is running on port ${port}`)
  console.log(`Listening on all network interfaces (0.0.0.0)`)
})
