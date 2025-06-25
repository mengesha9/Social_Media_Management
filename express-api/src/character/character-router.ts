import { Router } from "express"
import getUserInfo from "../utils/getUserInfo"
import { charactersTable, db, eq, onboardingTable } from "@squib/db"
import createClient from "../utils/createClient"
import generateCharacterFile from "./NEW_generation/generateCharacterFile"

const router = Router()

router.post("/create", async (req, res) => {
  const { userId, formValues } = req.body // values have already been validated by the frontend server
  if (!userId || !formValues) {
    return res.status(400).json({ error: "Missing userId or formValues" })
  }
  const { data: user, error: userError } = await getUserInfo(userId)

  if (userError || !user) {
    console.error(
      `[Character Creation] Error getting user: ${userError ? userError : userId}`
    )
    return res.status(404).json({ error: "User not found" })
  }

  const [newCharacterRow] = await db
    .insert(charactersTable)
    .values({
      userId,
      name: `${formValues.name}'s Persona`,
    })
    .returning({ id: charactersTable.id })

  let newOnboarding
  if (user.onboarding) {
    const [newOnboardingReturned] = await db
      .update(onboardingTable)
      .set({
        ...formValues,
        characterId: newCharacterRow.id,
      })
      .where(eq(onboardingTable.userId, user.id))
      .returning()
    newOnboarding = newOnboardingReturned
  } else {
    const [newOnboardingReturned] = await db
      .insert(onboardingTable)
      .values({
        ...formValues,
        userId: user.id,
        characterId: newCharacterRow.id,
      })
      .returning()
    newOnboarding = newOnboardingReturned
  }

  const supabase = createClient()

  const { data, error } = await supabase.auth.admin.getUserById(user.id)

  if (!data.user || error) {
    console.log("Failed to update user, no user returned or error")
    return { data: null, error: "User not found" }
  }

  if (parseInt(data.user.user_metadata.pending_access) !== 4) {
    // only if they are a new user, then they are in onboarding flow
    await supabase.auth.admin.updateUserById(user.id, {
      user_metadata: { pending_access: 2 },
    })
  }

  generateCharacterFile(
    { ...user, onboarding: newOnboarding },
    newCharacterRow.id
  )

  return res.status(200).json({ message: "Character generation started" })
})

// router.post("/apply-feedback", async (req, res) => {
//   const { userId } = req.body
//   if (!userId) {
//     return res.status(400).json({ error: "Missing userId" })
//   }

//   const character = await db.query.charactersTable.findFirst({
//     where: eq(charactersTable.userId, userId),
//   })

//   if (!character) {
//     return res.status(404).json({ error: "Character not found" })
//   }

//   const postsWithFeedback = await db.query.postFeedbackTable.findMany({
//     where: eq(postFeedbackTable.userId, userId),
//   })

//   try {
//     const result = await applyFeedback(character, postsWithFeedback, userId)

//     if (result.error) {
//       return res.status(500).json({ error: result.error })
//     }

//     return res.status(200).json({
//       message: "Feedback applied successfully",
//       data: result.data,
//     })
//   } catch (error) {
//     console.error(
//       `[Apply Feedback] Error applying feedback for user ${userId}:`,
//       error
//     )
//     return res.status(500).json({
//       error: "Failed to apply feedback",
//       details: error instanceof Error ? error.message : "Unknown error",
//     })
//   }
// })

export default router
