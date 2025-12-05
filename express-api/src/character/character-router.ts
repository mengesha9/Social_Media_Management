import {
  agentsTable,
  charactersTable,
  db,
  documentUploadsTable,
  eq,
  imageUploadsTable,
  inArray,
  onboardingTable,
  usersTable,
} from "@squib/db"
import { Router } from "express"

import logger from "@squib/logger"
import generateDocumentSummary from "./NEW_generation/documents/generateDocumentSummary"
import { processDocumentMemoriesWithSummary } from "./NEW_generation/documents/processDocumentMemories"
import generateImageSummary from "./NEW_generation/posts/generateImageSummary"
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

router.post("/generate-document-summary", async (req, res) => {
  // values have already been validated by the frontend server
  const { userId, uploadedDocuments } = req.body as { userId: string; uploadedDocuments: string[] }

  logger.info(
    `[EXPRESS API] Document summary request - userId: ${userId}, documents: ${uploadedDocuments?.length || 0}`,
  )

  if (!userId || !uploadedDocuments) {
    logger.error(
      "[Express API] Missing userId or uploadedDocuments - userId:",
      userId,
      "uploadedDocuments:",
      uploadedDocuments,
    )
    return res.status(400).json({ error: "Missing userId or uploadedDocuments" })
  }

  logger.info(`[EXPRESS API] Fetching document data for IDs: ${uploadedDocuments.join(", ")}`)

  const documentRows = await db
    .select()
    .from(documentUploadsTable)
    .where(inArray(documentUploadsTable.id, uploadedDocuments))

  logger.info(`[EXPRESS API] Found ${documentRows.length} documents in database`)

  // Log status of each document
  documentRows.forEach((doc) => {
    logger.info(
      `[EXPRESS API] Document "${doc.name}": isParsed=${doc.isParsed}, parsedPath=${doc.parsedPath}, hasAISummary=${!!doc.ai_summary}`,
    )
  })

  const needsSummary = documentRows.filter(
    (documentRow) => !documentRow.ai_summary && documentRow.isParsed,
  )
  const needsParsing = documentRows.filter((documentRow) => !documentRow.isParsed)
  const alreadyProcessed = documentRows.filter((documentRow) => !!documentRow.ai_summary)

  logger.info(
    `[EXPRESS API] Document status: ${needsSummary.length} need summary, ${needsParsing.length} need parsing, ${alreadyProcessed.length} already processed`,
  )

  if (needsParsing.length > 0) {
    logger.warn(
      `[EXPRESS API] ${needsParsing.length} documents are not parsed yet:`,
      needsParsing.map((d) => d.name),
    )
  }

  if (needsSummary.length === 0) {
    // No documents need summary generation, early exit
    logger.info("[EXPRESS API] No documents need summary generation, returning early")
    return res.status(200).json({ message: "No documents need summary generation" })
  }

  logger.info(`Generating ${needsSummary.length} document summaries for user ${userId}`)
  logger.debug(`Document rows: ${JSON.stringify(needsSummary, null, 2)}`)

  const summaryPromises = needsSummary.map(async (documentRow) => {
    const response = await generateDocumentSummary(documentRow)
    return response
  })

  // Use database transaction to ensure atomicity
  try {
    await db.transaction(async (tx) => {
      // Generate and save summaries
      const summary = await Promise.all(summaryPromises)
      let successfulSummaries = 0
      for (const res of summary) {
        if (res.documentSummary) {
          await tx
            .update(documentUploadsTable)
            .set({ ai_summary: res.documentSummary as any })
            .where(eq(documentUploadsTable.id, res.id))
          successfulSummaries++
          logger.info(`[EXPRESS] Saved summary for document ${res.id}`)
        } else {
          logger.error(`[EXPRESS] Failed to generate summary for document ${res.id}: ${res.error}`)
        }
      }

      logger.info(
        `[EXPRESS] ${successfulSummaries} document summaries generated and saved successfully for ${userId}`,
      )

      // Generate memory chunks from the processed documents
      const firstDocument = documentRows[0]
      if (firstDocument?.agentId) {
        logger.info(`Generating memory chunks for ${summary.length} documents`)

        const processedDocuments = summary
          .filter((res) => res.documentSummary !== null)
          .map((res) => ({
            id: res.id,
            summary: res.documentSummary,
          }))

        if (processedDocuments.length > 0) {
          // Create an array to store memory results
          const memoryResults = []

          // Process each document with its summary
          for (const processedDoc of processedDocuments) {
            // Find the original document row
            const originalDoc = documentRows.find((d) => d.id === processedDoc.id)
            if (originalDoc) {
              // Create a modified document with the new summary for memory processing
              const docWithSummary = {
                ...originalDoc,
                ai_summary: processedDoc.summary as any,
              }

              // Process memories with the updated document
              const result = await processDocumentMemoriesWithSummary(
                docWithSummary,
                firstDocument.agentId!,
              )
              memoryResults.push(result)
            }
          }

          const totalMemories = memoryResults.reduce(
            (sum, result) => sum + result.memoriesCreated,
            0,
          )
          logger.info(
            `[EXPRESS] Generated ${totalMemories} memory chunks from ${processedDocuments.length} documents`,
          )

          // Update document status to "AI Analyzed" for successfully processed documents
          for (let i = 0; i < processedDocuments.length; i++) {
            const documentId = processedDocuments[i].id
            const memoryResult = memoryResults[i]

            if (memoryResult && memoryResult.success) {
              await tx
                .update(documentUploadsTable)
                .set({
                  updated_at: new Date(),
                })
                .where(eq(documentUploadsTable.id, documentId))

              logger.debug(
                `[EXPRESS] Updated document ${documentId} status to "AI Analyzed" with ${memoryResult.memoriesCreated} memories`,
              )
            } else if (memoryResult) {
              logger.error(
                `[EXPRESS] Failed to generate memories for document ${documentId}: ${memoryResult.error}`,
              )
            }
          }

          const successfulCount = memoryResults.filter((r) => r.success).length
          logger.info(`[EXPRESS] Updated ${successfulCount} documents to "AI Analyzed" status`)
        }
      }
    })
  } catch (transactionError) {
    logger.error("Error in document processing transaction:", transactionError)
    return res.status(500).json({
      error: "Failed to process documents and generate memories",
    })
  }

  return res.status(200).json({
    message: "Document summaries and memories generated successfully",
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

    if (
      !("onboarding" in user) ||
      !user.onboarding ||
      !Array.isArray(user.onboarding) ||
      user.onboarding.length === 0
    ) {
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

router.post("/set-daily-topics", async (req, res) => {
  const { userId, agentId, topics } = req.body as {
    userId: string
    agentId: string
    topics: string[] | Array<{ topic: string; expiresAt: string }>
    expiresAt?: string // For backward compatibility
  }

  if (!userId || !agentId || !topics || !Array.isArray(topics) || topics.length === 0) {
    logger.error(
      "[Express API] Missing required fields - userId:",
      userId,
      "agentId:",
      agentId,
      "topics:",
      topics,
    )
    return res.status(400).json({ error: "Missing required fields" })
  }

  // Normalize to new format
  let normalizedTopics: Array<{ topic: string; expiresAt: string }>
  if (typeof topics[0] === "string") {
    const expiresAt = req.body.expiresAt as string
    if (!expiresAt) {
      return res.status(400).json({ error: "Missing expiresAt for old format" })
    }
    normalizedTopics = (topics as string[]).map((topic) => ({ topic, expiresAt }))
  } else {
    normalizedTopics = topics as Array<{ topic: string; expiresAt: string }>
  }

  try {
    // Get the specific agent by ID and verify ownership
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    // Verify the agent belongs to the user
    if (agent.userId !== userId) {
      logger.error(
        `[Express API] User ${userId} attempted to set daily topics for agent ${agentId} owned by ${agent.userId}`,
      )
      return res.status(403).json({ error: "Unauthorized: Agent does not belong to user" })
    }

    // Get the character for this agent
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.agentId, agent.id),
    })

    if (!character) {
      return res.status(404).json({ error: "Character not found for agent" })
    }

    // Update the character with daily topics (new format: per-topic expiration)
    await db
      .update(charactersTable)
      .set({
        dailyTopics: {
          topics: normalizedTopics,
          setAt: new Date().toISOString(),
        } as { topics: Array<{ topic: string; expiresAt: string }>; setAt: string },
      })
      .where(eq(charactersTable.id, character.id))

    logger.info(
      `[Express API] Set daily topics for agent ${agentId} character ${character.id}: ${normalizedTopics.map((t) => t.topic).join(", ")}`,
    )

    return res.status(200).json({ success: true })
  } catch (error) {
    logger.error("[Express API] Error setting daily topics:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.post("/clear-daily-topics", async (req, res) => {
  const { userId, agentId } = req.body as { userId: string; agentId: string }

  if (!userId || !agentId) {
    logger.error("[Express API] Missing required fields - userId:", userId, "agentId:", agentId)
    return res.status(400).json({ error: "Missing required fields" })
  }

  try {
    // Get the specific agent by ID and verify ownership
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    // Verify the agent belongs to the user
    if (agent.userId !== userId) {
      logger.error(
        `[Express API] User ${userId} attempted to clear daily topics for agent ${agentId} owned by ${agent.userId}`,
      )
      return res.status(403).json({ error: "Unauthorized: Agent does not belong to user" })
    }

    // Get the character for this agent
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.agentId, agent.id),
    })

    if (!character) {
      return res.status(404).json({ error: "Character not found for agent" })
    }

    // Clear the daily topics
    await db
      .update(charactersTable)
      .set({
        dailyTopics: null,
      })
      .where(eq(charactersTable.id, character.id))

    logger.info(`[Express API] Cleared daily topics for agent ${agentId} character ${character.id}`)

    return res.status(200).json({ success: true })
  } catch (error) {
    logger.error("[Express API] Error clearing daily topics:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.post("/set-engagement-rules", async (req, res) => {
  const { userId, agentId, rules } = req.body as {
    userId: string
    agentId: string
    rules: Array<{ topic: string; guideline: string }>
  }

  if (!userId || !agentId || !rules) {
    logger.error(
      "[Express API] Missing required fields - userId:",
      userId,
      "agentId:",
      agentId,
      "rules:",
      rules,
    )
    return res.status(400).json({ error: "Missing required fields" })
  }

  try {
    // Get the specific agent by ID and verify ownership
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    // Verify the agent belongs to the user
    if (agent.userId !== userId) {
      logger.error(
        `[Express API] User ${userId} attempted to set engagement rules for agent ${agentId} owned by ${agent.userId}`,
      )
      return res.status(403).json({ error: "Unauthorized: Agent does not belong to user" })
    }

    // Get the character for this agent
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.agentId, agent.id),
    })

    if (!character) {
      return res.status(404).json({ error: "Character not found for agent" })
    }

    // Update the character with engagement rules
    await db
      .update(charactersTable)
      .set({
        dailyEngagementRules: rules,
      })
      .where(eq(charactersTable.id, character.id))

    logger.info(
      `[Express API] Set engagement rules for agent ${agentId} character ${character.id}: ${rules.length} rules`,
    )

    return res.status(200).json({ success: true })
  } catch (error) {
    logger.error("[Express API] Error setting engagement rules:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

router.post("/clear-engagement-rules", async (req, res) => {
  const { userId, agentId } = req.body as { userId: string; agentId: string }

  if (!userId || !agentId) {
    logger.error("[Express API] Missing required fields - userId:", userId, "agentId:", agentId)
    return res.status(400).json({ error: "Missing required fields" })
  }

  try {
    // Get the specific agent by ID and verify ownership
    const agent = await db.query.agentsTable.findFirst({
      where: eq(agentsTable.id, agentId),
    })

    if (!agent) {
      return res.status(404).json({ error: "Agent not found" })
    }

    // Verify the agent belongs to the user
    if (agent.userId !== userId) {
      logger.error(
        `[Express API] User ${userId} attempted to clear engagement rules for agent ${agentId} owned by ${agent.userId}`,
      )
      return res.status(403).json({ error: "Unauthorized: Agent does not belong to user" })
    }

    // Get the character for this agent
    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.agentId, agent.id),
    })

    if (!character) {
      return res.status(404).json({ error: "Character not found for agent" })
    }

    // Clear the engagement rules
    await db
      .update(charactersTable)
      .set({
        dailyEngagementRules: [],
      })
      .where(eq(charactersTable.id, character.id))

    logger.info(
      `[Express API] Cleared engagement rules for agent ${agentId} character ${character.id}`,
    )

    return res.status(200).json({ success: true })
  } catch (error) {
    logger.error("[Express API] Error clearing engagement rules:", error)
    return res.status(500).json({ error: "Internal server error" })
  }
})

export default router
