import {
  db,
  documentUploadsTable,
  eq,
  imageUploadsTable,
  inArray,
  videoUploadsTable,
} from "@squib/db"
import logger from "@squib/logger"
import { TRPCContext } from "@squib/trpc"
import generateDocumentSummary from "../character/NEW_generation/documents/generateDocumentSummary"
import { processDocumentMemoriesWithSummary } from "../character/NEW_generation/documents/processDocumentMemories"
import generateImageSummary from "../character/NEW_generation/posts/generateImageSummary"
import generateVideoSummary from "../character/NEW_generation/posts/generateVideoSummary"
import { generateImageCore } from "../images/generateImage"

export async function handleGenerateImageSummary(
  input: { uploadedImages: string[] },
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new Error("Unauthorized")
  }

  const { uploadedImages } = input

  const imageRows = await db
    .select()
    .from(imageUploadsTable)
    .where(inArray(imageUploadsTable.id, uploadedImages))

  const needsSummary = imageRows.filter((imageRow) => !imageRow.ai_summary)

  if (needsSummary.length === 0) {
    return { message: "No images need summary generation", summariesGenerated: 0 }
  }

  logger.info(`Generating ${needsSummary.length} image summaries for user ${ctx.userId}`)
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

  logger.info(`[TRPC] ${summary.length} image summaries generated successfully for ${ctx.userId}`)

  return {
    message: "Image summaries generated successfully",
    summariesGenerated: summary.length,
  }
}

export async function handleGenerateDocumentSummary(
  input: { uploadedDocuments: string[] },
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new Error("Unauthorized")
  }

  const { uploadedDocuments } = input

  logger.info(
    `[TRPC] Document summary request - userId: ${ctx.userId}, documents: ${uploadedDocuments?.length || 0}`,
  )

  logger.info(`[TRPC] Fetching document data for IDs: ${uploadedDocuments.join(", ")}`)

  const documentRows = await db
    .select()
    .from(documentUploadsTable)
    .where(inArray(documentUploadsTable.id, uploadedDocuments))

  logger.info(`[TRPC] Found ${documentRows.length} documents in database`)

  // Log status of each document
  documentRows.forEach((doc) => {
    logger.info(
      `[TRPC] Document "${doc.name}": isParsed=${doc.isParsed}, parsedPath=${doc.parsedPath}, hasAISummary=${!!doc.ai_summary}`,
    )
  })

  const needsSummary = documentRows.filter(
    (documentRow) => !documentRow.ai_summary && documentRow.isParsed,
  )
  const needsParsing = documentRows.filter((documentRow) => !documentRow.isParsed)
  const alreadyProcessed = documentRows.filter((documentRow) => !!documentRow.ai_summary)

  logger.info(
    `[TRPC] Document status: ${needsSummary.length} need summary, ${needsParsing.length} need parsing, ${alreadyProcessed.length} already processed`,
  )

  if (needsParsing.length > 0) {
    logger.warn(
      `[TRPC] ${needsParsing.length} documents are not parsed yet:`,
      needsParsing.map((d) => d.name),
    )
  }

  if (needsSummary.length === 0) {
    logger.info("[TRPC] No documents need summary generation, returning early")
    return {
      message: "No documents need summary generation",
      summariesGenerated: 0,
      memoriesCreated: 0,
    }
  }

  logger.info(`Generating ${needsSummary.length} document summaries for user ${ctx.userId}`)
  logger.debug(`Document rows: ${JSON.stringify(needsSummary, null, 2)}`)

  const summaryPromises = needsSummary.map(async (documentRow) => {
    const response = await generateDocumentSummary(documentRow)
    return response
  })

  let totalMemories = 0

  // Use database transaction to ensure atomicity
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
        logger.info(`[TRPC] Saved summary for document ${res.id}`)
      } else {
        logger.error(`[TRPC] Failed to generate summary for document ${res.id}: ${res.error}`)
      }
    }

    logger.info(
      `[TRPC] ${successfulSummaries} document summaries generated and saved successfully for ${ctx.userId}`,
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

        totalMemories = memoryResults.reduce((sum, result) => sum + result.memoriesCreated, 0)
        logger.info(
          `[TRPC] Generated ${totalMemories} memory chunks from ${processedDocuments.length} documents`,
        )

        // Update document status for successfully processed documents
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
              `[TRPC] Updated document ${documentId} with ${memoryResult.memoriesCreated} memories`,
            )
          } else if (memoryResult) {
            logger.error(
              `[TRPC] Failed to generate memories for document ${documentId}: ${memoryResult.error}`,
            )
          }
        }

        const successfulCount = memoryResults.filter((r) => r.success).length
        logger.info(`[TRPC] Successfully processed ${successfulCount} documents`)
      }
    }
  })

  return {
    message: "Document summaries and memories generated successfully",
    summariesGenerated: needsSummary.length,
    memoriesCreated: totalMemories,
  }
}

export async function handleGenerateImage(
  input: {
    agentId: string
    prompt: string
    styleTemplate?: "corporate" | "lifestyle" | "product" | "abstract"
    variantCount?: number
    sourceImageId?: string
    model?: "dall-e-3" | "gpt-image-1" | "flux-pro" | "flux-dev" | "flux-schnell"
  },
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new Error("Unauthorized")
  }

  const { agentId, prompt, styleTemplate, variantCount, sourceImageId, model } = input

  const result = await generateImageCore({
    userId: ctx.userId,
    agentId,
    prompt,
    styleTemplate,
    variantCount,
    sourceImageId,
    model,
  })

  if (!result.success) {
    throw new Error(result.error || "Failed to generate image")
  }

  return result
}

export async function handleGenerateVideoSummary(
  input: { uploadedVideos: string[] },
  ctx: TRPCContext,
) {
  if (!ctx.userId) {
    throw new Error("Unauthorized")
  }

  const { uploadedVideos } = input

  const videoRows = await db
    .select()
    .from(videoUploadsTable)
    .where(inArray(videoUploadsTable.id, uploadedVideos))

  const needsSummary = videoRows.filter((videoRow) => !videoRow.ai_summary)

  if (needsSummary.length === 0) {
    return { message: "No videos need summary generation", summariesGenerated: 0 }
  }

  logger.info(`[TRPC] Generating ${needsSummary.length} video summaries for user ${ctx.userId}`)

  // Process videos sequentially to avoid rate limits with Gemini
  const results = []
  for (const videoRow of needsSummary) {
    const response = await generateVideoSummary(videoRow)
    results.push(response)

    // Update the database immediately after each summary
    if (response.videoSummary) {
      await db
        .update(videoUploadsTable)
        .set({ ai_summary: response.videoSummary })
        .where(eq(videoUploadsTable.id, response.id))
    }
  }

  const successCount = results.filter((r) => r.videoSummary !== null).length
  logger.info(`[TRPC] ${successCount} video summaries generated successfully for ${ctx.userId}`)

  return {
    message: "Video summaries generated successfully",
    summariesGenerated: successCount,
  }
}
