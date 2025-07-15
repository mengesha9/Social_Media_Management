import { Router } from "express"
import getUserInfo from "../utils/getUserInfo"
import {
  agentFeedbackTable,
  charactersTable,
  db,
  eq,
  onboardingTable,
  postFeedbackDisplayTable,
  postFeedbackTable,
  usersTable,
  imageUploadsTable,
} from "@squib/db"
import createClient from "../utils/createClient"
import generateCharacterFile from "./NEW_generation/generateCharacterFile"
import generatePosts from "./NEW_generation/posts/generatePosts"
import generateReplies from "./NEW_generation/posts/generateReplies"
import applyFeedback from "./feedback/applyFeedback"
import generateImageSummary from "./NEW_generation/posts/generateImageSummary"

const router = Router()

router.post("/create", async (req, res) => {
  const { userId, formValues } = req.body // values have already been validated by the frontend server
  if (!userId || !formValues) {
    return res.status(400).json({ error: "Missing userId or formValues" })
  }
  const { data: user, error: userError } = await getUserInfo(userId, { withOnboarding: true })

  if (userError || !user) {
    console.error(
      `[Character Creation] Error getting user: ${userError ? userError : userId}`
    )
    return res.status(404).json({ error: "User not found" })
  }

  let newOnboarding
  if (user.onboarding) {
    const [newOnboardingReturned] = await db
      .update(onboardingTable)
      .set(formValues)
      .where(eq(onboardingTable.userId, user.id))
      .returning()
    newOnboarding = newOnboardingReturned
  } else {
    const [newOnboardingReturned] = await db
      .insert(onboardingTable)
      .values({
        ...formValues,
        userId: user.id,
      })
      .returning()
    newOnboarding = newOnboardingReturned
  }

  const supabase = createClient()

  const { data, error } = await supabase.auth.admin.getUserById(user.id)

  if (!data.user || error) {
    console.error("Failed to update user, no user returned or error", error)
    return { data: null, error: "User not found" }
  }

  if (parseInt(data.user.user_metadata.pending_access) !== 4) {
    // only if they are a new user, then they are in onboarding flow
    await supabase.auth.admin.updateUserById(user.id, {
      user_metadata: { pending_access: 2 },
    })
  }

  generateCharacterFile({ ...user, onboarding: newOnboarding })

  return res.status(200).json({ message: "Character generation started" })
})

router.post("/generate-feedback", async (req, res) => {
  const { userId, formValues } = req.body
  if (!userId || !formValues) {
    console.error(
      `[Generate Feedback] Missing userId or formValues: ${userId} ${formValues}`
    )
    return res.status(400).json({ error: "Missing userId or formValues" })
  }

  const user = await db.query.usersTable.findFirst({
    where: eq(usersTable.id, userId),
    with: {
      onboarding: true,
    },
  })
  if (!user) {
    console.error(`[Generate Feedback] User not found: ${userId}`)
    return res.status(404).json({ error: "User not found" })
  }

  if (!user.onboarding) {
    console.error(`[Generate Feedback] Onboarding not found: ${userId}`)
    return res.status(404).json({ error: "Onboarding not found" })
  }

  if (!user.onboarding.characterId) {
    console.error(`[Generate Feedback] CharacterId not found: ${userId}`)
    return res.status(404).json({ error: "CharacterId not found" })
  }

  const character = await db.query.charactersTable.findFirst({
    where: eq(charactersTable.id, user.onboarding.characterId),
  })

  if (!character) {
    return res.status(404).json({ error: "Character not found" })
  }

  const oldDbFeedback = await db.query.agentFeedbackTable.findMany({
    where: eq(agentFeedbackTable.userId, userId),
  })

  applyFeedback(user, character, formValues, oldDbFeedback)

  return res.status(200).json({ message: "Feedback being applied" })
})

router.post("/generate-image-summary", async (req, res) => {
  const { userId, imagePath } = req.body // values have already been validated by the frontend server
  
  if (!userId || !imagePath) {
    console.error("[Express API] Missing userId or imagePath - userId:", userId, "imagePath:", imagePath)
    return res.status(400).json({ error: "Missing userId or formValues" })
  }
  const { data: user, error: userError } = await getUserInfo(userId, { withOnboarding: true })

  if (userError || !user) {
    console.error(
      `[Character Creation] Error getting user: ${userError ? userError : userId}`
    )
    return res.status(404).json({ error: "User not found" })
  }

  const response = await generateImageSummary(imagePath)
  await db.update(imageUploadsTable).set({
    ai_summary: response.imageSummary,
  }).where(eq(imageUploadsTable.userId, userId))

  return res.status(200).json({ imageSummary: response.imageSummary })
})

export default router
