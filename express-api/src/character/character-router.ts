import { Router } from "express"
import { db, eq, imageUploadsTable, agentsTable, inArray, usersTable, onboardingTable } from "@squib/db"

import generateImageSummary from "./NEW_generation/posts/generateImageSummary"
import logger from "@squib/logger"
import sendEmailOnCompletion from "./utils/sendEmailOnCompletion"

const router = Router()

router.post("/generate-image-summary", async (req, res) => {
  // values have already been validated by the frontend server
  const { userId, uploadedImages } = req.body as { userId: string; uploadedImages: string[] }
  if (!userId || !uploadedImages) {
    logger.error(
      "[Express API] Missing userId or uploadedImages - userId:",
      userId,
      "uploadedImages:",
      uploadedImages,
    )
    return res.status(400).json({ error: "Missing userId or uploadedImages" })
  }

  const imageRows = await db
    .select()
    .from(imageUploadsTable)
    .where(inArray(imageUploadsTable.id, uploadedImages))

  const needsSummary = imageRows.filter((imageRow) => !imageRow.ai_summary)

  if (needsSummary.length === 0) {
    // No images need summary generation, early exit
    return res.status(200).json({ message: "No images need summary generation" })
  }

  logger.info(`Generating ${needsSummary.length} image summaries for user ${userId}`)
  logger.debug(`Image rows: ${JSON.stringify(needsSummary, null, 2)}`)

  const summaryPromises = needsSummary.map(async (imageRow) => {
    const response = await generateImageSummary(imageRow)
    return response
  })

  const summary = await Promise.all(summaryPromises)
  for (const res of summary) {
    await db
      .update(imageUploadsTable)
      .set({ ai_summary: res.imageSummary })
      .where(eq(imageUploadsTable.id, res.id))
  }

  logger.info(`[EXPRESS] ${summary.length} image summaries generated successfully for ${userId}`)

  return res.status(200).json({
    message: "Image summaries generated successfully",
  })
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
    logger.error("Error validating agent ownership:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

// router.post("/scheduled-refinement", async (req, res) => {
//   try {
//     const actions = await db.query.actionsTable.findMany({})

//     if (!actions || actions.length === 0) {
//       return res.status(404).json({ error: "[Scheduled Refinement] No actions found" })
//     }

//     logger.info(`[Scheduled Refinement] Found ${actions.length} actions to process`)

//     const agentActionMap = new Map<string, AgentActions[]>()

//     for (const action of actions) {
//       if (!agentActionMap.has(action.agentId)) {
//         agentActionMap.set(action.agentId, [])
//       }
//       agentActionMap.get(action.agentId)!.push(action)
//     }

//     logger.info(`[Scheduled Refinement] Processing ${agentActionMap.size} unique agents`)

//     for (const [agentId, agentActions] of agentActionMap) {
//       try {
//         // Get the agent to find the user
//         const agent = await db.query.elizaAgentTable.findFirst({
//           where: eq(elizaAgentTable.id, agentId),
//         })

//         if (!agent) {
//           logger.error(`[Scheduled Refinement] Agent not found for agentId ${agentId}`)
//           continue
//         }

//         scheduledRefinement(agentActions)

//       } catch (error) {
//         logger.error(`[Scheduled Refinement] Error processing agent ${agentId}:`, error)
//       }
//     }

//     return res.status(200).json({ message: "Refinement completed" })
//   } catch (error) {
//     logger.error("[Scheduled Refinement] Error:", error)
//     return res.status(500).json({ error: "Internal server error" })
//   }
// })

router.post("/send-completion-email", async (req, res) => {
  const { userId, agentId, onboardingId } = req.body

  if (!userId || !agentId || !onboardingId) {
    return res.status(400).json({ error: "Missing required fields" })
  }

  try {
    // Get user info with onboarding
    const user = await db.query.usersTable.findFirst({
      where: eq(usersTable.id, userId),
      with: {
        onboarding: {
          where: eq(onboardingTable.id, onboardingId),
        },
      },
    })

    if (!user) {
      return res.status(404).json({ error: "User not found" })
    }

    if (!user.onboarding || user.onboarding.length === 0) {
      return res.status(404).json({ error: "Onboarding not found" })
    }

    // Send the email
    const result = await sendEmailOnCompletion({
      ...user,
      onboarding: user.onboarding[0],
    })

    if (result.success) {
      logger.info(`[Express API] Completion email sent successfully to ${user.email}`)
      return res.status(200).json({ message: "Email sent successfully" })
    } else {
      logger.error(`[Express API] Failed to send completion email: ${result.error}`)
      return res.status(500).json({ error: result.error || "Failed to send email" })
    }
  } catch (error) {
    logger.error("[Express API] Error sending completion email:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

export default router
