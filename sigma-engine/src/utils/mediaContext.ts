import {
  and,
  db,
  eq,
  ImageSummary,
  imageUploadsTable,
  InferSelectModel,
  isNotNull,
  VideoSummary,
  videoUploadsTable,
} from "@squib/db"
import logger from "@squib/logger"

/**
 * Fetches and formats video/image summaries as context for character refinement
 * This context helps the agent understand the type of content the user creates
 */
export async function getMediaContentContext(agentId: string): Promise<{
  imageContext: string | null
  videoContext: string | null
  combinedContext: string | null
}> {
  try {
    // Fetch images with AI summaries
    const images = await db.query.imageUploadsTable.findMany({
      where: and(eq(imageUploadsTable.agentId, agentId), isNotNull(imageUploadsTable.ai_summary)),
      limit: 10, // Limit to most recent 10 for context
      orderBy: (table, { desc }) => [desc(table.created_at)],
    })

    // Fetch videos with AI summaries
    const videos = await db.query.videoUploadsTable.findMany({
      where: and(eq(videoUploadsTable.agentId, agentId), isNotNull(videoUploadsTable.ai_summary)),
      limit: 10,
      orderBy: (table, { desc }) => [desc(table.created_at)],
    })

    let imageContext: string | null = null
    let videoContext: string | null = null

    // Format image summaries
    if (images.length > 0) {
      const imageSummaries = images
        .map((img, i) => {
          const summary = img.ai_summary as ImageSummary
          if (!summary) return null
          return `Image ${i + 1}: ${summary.subjects.join(", ")} - ${summary.mood} mood, ${summary.activity}`
        })
        .filter(Boolean)

      if (imageSummaries.length > 0) {
        imageContext = `USER'S IMAGE CONTENT:\n${imageSummaries.join("\n")}`
      }
    }

    // Format video summaries
    if (videos.length > 0) {
      const videoSummaries = videos
        .map((vid, i) => {
          const summary = vid.ai_summary as VideoSummary
          if (!summary) return null
          const timeContext = summary.setting.time_of_day ? ` (${summary.setting.time_of_day})` : ""
          return `Video ${i + 1}: ${summary.subjects.join(", ")} - ${summary.mood} mood, ${summary.activity}${timeContext}`
        })
        .filter(Boolean)

      if (videoSummaries.length > 0) {
        videoContext = `USER'S VIDEO CONTENT:\n${videoSummaries.join("\n")}`
      }
    }

    // Combine contexts
    const combinedParts = [imageContext, videoContext].filter(Boolean)
    const combinedContext = combinedParts.length > 0 ? combinedParts.join("\n\n") : null

    logger.debug(
      `[mediaContext] Fetched context for agent ${agentId}: ${images.length} images, ${videos.length} videos`,
    )

    return { imageContext, videoContext, combinedContext }
  } catch (error) {
    logger.error("[mediaContext] Error fetching media context:", error)
    return { imageContext: null, videoContext: null, combinedContext: null }
  }
}

/**
 * Extract content themes from media summaries for character topics
 */
export function extractContentThemes(
  images: InferSelectModel<typeof imageUploadsTable>[],
  videos: InferSelectModel<typeof videoUploadsTable>[],
): string[] {
  const themes = new Set<string>()

  // Extract from images
  images.forEach((img) => {
    const summary = img.ai_summary as ImageSummary | null
    if (!summary) return

    summary.subjects.forEach((s) => themes.add(s.toLowerCase()))
    if (summary.activity) themes.add(summary.activity.toLowerCase())
    if (summary.mood) themes.add(summary.mood.toLowerCase())
  })

  // Extract from videos
  videos.forEach((vid) => {
    const summary = vid.ai_summary as VideoSummary | null
    if (!summary) return

    summary.subjects.forEach((s) => themes.add(s.toLowerCase()))
    if (summary.activity) themes.add(summary.activity.toLowerCase())
    if (summary.mood) themes.add(summary.mood.toLowerCase())
  })

  return Array.from(themes).slice(0, 10) // Limit to top 10 themes
}
