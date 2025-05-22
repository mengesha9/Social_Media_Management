import { Router } from "express"
import { getTwitterClient } from "../utils/twitter-client"

const router = Router()

router.post("/create", async (req, res) => {
  console.log("Creating character")
  const { username, email, password, userId } = req.body

  if (!username || !email || !password || !userId) {
    return res.status(400).json({ error: "Missing required fields" })
  }
  const client = await getTwitterClient(userId)

  return res.status(200).json({ message: "Character created" })
})

export default router
