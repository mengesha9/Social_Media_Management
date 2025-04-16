import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import agentsRouter from "./routes/agent-routes"
import stripeRouter from "./routes/stripe-routes"

dotenv.config()

const app = express()
const port = process.env.PORT || 8081
// create before middleware
app.use("/stripe", stripeRouter)

// Middleware
app.use(express.json())
app.use(cors())

// Routes
app.use("/agents", agentsRouter)

// Health check route
app.get("/health", (req, res) => {
  res.json({ status: "ok" })
})

app.listen(port, () => {
  console.log(`Server is running on port ${port}`)
})
