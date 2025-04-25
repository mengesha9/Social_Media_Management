import { Router } from "express"

const router = Router()

// route to create a new action
router.post("/create", (req, res) => {
  res.json({ message: "Action created successfully" })
})

export default router
