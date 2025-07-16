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
  agentsTable,
  actionsTable,
} from "@squib/db"
import createClient from "../utils/createClient"
import generateCharacterFile from "./NEW_generation/generateCharacterFile"
import applyFeedback from "./feedback/applyFeedback"
import generateMBTI from "./brigs/generateMBTI"
import applyOverallFeedback from "./feedback/applyOverallFeedback"

const router = Router()

router.post("/create", async (req, res) => {
  const { userId, formValues } = req.body // values have already been validated by the frontend server
  if (!userId || !formValues) {
    return res.status(400).json({ error: "Missing userId or formValues" })
  }
  const { data: user, error: userError } = await getUserInfo(userId, {
    withOnboarding: true,
  })

  if (userError || !user) {
    console.error(`[Character Creation] Error getting user: ${userError ? userError : userId}`)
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
    console.error(`[Generate Feedback] Missing userId or formValues: ${userId} ${formValues}`)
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

router.post("/generate-mbti", async (req, res) => {
  console.log("[EXPRESS] === MBTI Generation Route Started ===")
  console.log("[EXPRESS] Request body:", JSON.stringify(req.body, null, 2))
  console.log("[EXPRESS] Request headers:", JSON.stringify(req.headers, null, 2))

  const { userId, characterId, userName } = req.body

  console.log("[EXPRESS] Extracted userId:", userId)
  console.log("[EXPRESS] Extracted agentId (received as characterId):", characterId)

  if (!userId || !characterId) {
    console.log("[EXPRESS] Missing required fields - userId:", !!userId, "agentId:", !!characterId)
    return res.status(400).json({ error: "Missing userId or agentId" })
  }

  try {
    console.log("[EXPRESS] About to query agent from database...")

    // Verify user owns this agent
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, characterId),
    })

    console.log("[EXPRESS] Database query result:", agent ? "Agent found" : "Agent not found")
    console.log("[EXPRESS] Agent userId:", agent?.userId)
    console.log("[EXPRESS] Request userId:", userId)

    if (!agent || agent.userId !== userId) {
      console.log(
        "[EXPRESS] Authorization failed - agent exists:",
        !!agent,
        "user match:",
        agent?.userId === userId,
      )
      return res.status(403).json({ error: "Unauthorized access to agent" })
    }

    console.log("[EXPRESS] Authorization successful, calling generateMBTI service...")

    // Start MBTI generation with agentId
    const result = await generateMBTI({
      userId,
      agentId: characterId,
      userName,
    })

    console.log("[EXPRESS] generateMBTI service result:", {
      hasData: !!result?.data,
      hasError: !!result?.error,
      error: result?.error,
    })

    if (result?.error) {
      console.log("[EXPRESS] MBTI generation failed:", result?.error)
      return res.status(500).json({ error: result?.error })
    }

    console.log("[EXPRESS] MBTI generation successful")
    return res.status(200).json(result)
  } catch (error) {
    console.error("[EXPRESS] Exception in MBTI generation route:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.post("/submit-overall-feedback", async (req, res) => {
  const { userId, feedback, agentId } = req.body
  if (!userId || !feedback || !agentId) {
    return res.status(400).json({ error: "Missing userId, feedback, or agentId" })
  }

  // TODO implement here
  applyOverallFeedback(userId, feedback, agentId)

  return res.status(200).json({ message: "Overall feedback submitted" })
})

router.post("/validate-ownership", async (req, res) => {
  const { userId, agentId } = req.body
  
  if (!userId || !agentId) {
    return res.status(400).json({ error: "Missing userId or agentId" })
  }

  try {
    // Query the agent to verify ownership
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    if (agent.userId !== userId) {
      return res.status(403).json({ error: "Unauthorized access to agent" })
    }

    return res.status(200).json({ message: "Agent ownership validated" })
  } catch (error) {
    console.error("Error validating agent ownership:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

// router.post("/scheduled-refinement", async (req, res) => {
//   try {
//     const actions = await db.query.actionsTable.findMany({})

//     if (!actions || actions.length === 0) {
//       return res.status(404).json({ error: "[Scheduled Refinement] No actions found" })
//     }

//     console.log(`[Scheduled Refinement] Found ${actions.length} actions to process`)

//     const agentActionMap = new Map<string, AgentActions[]>()

//     for (const action of actions) {
//       if (!agentActionMap.has(action.agentId)) {
//         agentActionMap.set(action.agentId, [])
//       }
//       agentActionMap.get(action.agentId)!.push(action)
//     }

//     console.log(`[Scheduled Refinement] Processing ${agentActionMap.size} unique agents`)

//     for (const [agentId, agentActions] of agentActionMap) {
//       try {
//         // Get the agent to find the user
//         const agent = await db.query.elizaAgentTable.findFirst({
//           where: eq(elizaAgentTable.id, agentId),
//         })

//         if (!agent) {
//           console.error(`[Scheduled Refinement] Agent not found for agentId ${agentId}`)
//           continue
//         }

//         scheduledRefinement(agentActions)

//       } catch (error) {
//         console.error(`[Scheduled Refinement] Error processing agent ${agentId}:`, error)
//       }
//     }

//     return res.status(200).json({ message: "Refinement completed" })
//   } catch (error) {
//     console.error("[Scheduled Refinement] Error:", error)
//     return res.status(500).json({ error: "Internal server error" })
//   }
// })

export default router
