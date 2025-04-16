import { Router } from "express"
import { authenticateToken } from "../middleware/auth"

const router = Router()

// Protected route that requires authentication
router.get("/agents/status", authenticateToken, (req, res) => {
  res.json({ status: "ok", user: req.user })
})

// Public route that doesn't require authentication
router.post("/action/create", (req, res) => {
  res.json({ message: "Action created successfully" })
})

export default router
