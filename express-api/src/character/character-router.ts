import { Router } from "express"
import generateCharacterWithPosts from "./generateCharacterFile"
import getUserInfo from "../utils/getUserInfo"

const router = Router()

router.post("/create", async (req, res) => {
  const { userId } = req.body
  if (!userId) {
    return res.status(400).json({ error: "Missing userId" })
  }
  // gonna uncomment this when we start the official onboarding
  const { data: user, error: userError } = await getUserInfo(userId)

  if (userError || !user) {
    console.error(
      `[Character Creation] Error getting user: ${userError ? userError : userId}`
    )
    return res.status(404).json({ error: "User not found" })
  }
  if (!user.business || !user.onboardingProcess) {
    console.error(`[Character Creation] User is not onboarded: ${userId}`)
    return res.status(400).json({ error: "User is not onboarded" })
  }

  //   // now queue character creation

  generateCharacterWithPosts(user)

  return res
    .status(200)
    .json({ data: "Character creation started successfully" })

  // return res.status(200).json(linkedinData)
})

export default router
