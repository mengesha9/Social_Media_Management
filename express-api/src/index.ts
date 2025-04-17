import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import agentsRouter from "./routes/agent-routes"
import stripeRouter from "./routes/stripe-routes"
import actionsRouter from "./routes/actions-routes"

dotenv.config()

const app = express()
const port = process.env.PORT || 8081
// create before middleware
app.use(express.json())
app.use(cors())
app.use("/stripe", stripeRouter)
app.use("/actions", actionsRouter)

// Middleware

// Routes
app.use("/agents", agentsRouter)

// Health check route
app.get("/health", (req, res) => {
  res.json({ status: "ok" })
})

app.listen(port, () => {
  console.log(`Server is running on port ${port}`)
})
