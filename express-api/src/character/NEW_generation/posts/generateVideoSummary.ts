import { InferSelectModel, VideoSummary, videoUploadsTable } from "@squib/db"
import callLLM from "@squib/llm"
import logger from "@squib/logger"
import z from "zod"
import createClient from "../../../utils/createClient"

// Use GOOGLE_API_KEY for Gemini
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY!

type GenerateVideoSummaryResponse = {
  id: string
  videoSummary: VideoSummary | null
  error: string | null
}

const videoSummarySchema = z.object({
  // Core visual elements
  subjects: z
    .array(z.string())
    .describe(
      "Main subjects in the video like people, objects, animals, buildings, landscapes, food, vehicles",
    ),

  setting: z.object({
    location: z.string().describe("indoor/outdoor/specific place"),
    environment: z.string().describe("description of surroundings"),
    time_of_day: z
      .union([z.enum(["morning", "afternoon", "evening", "night", "unknown"]), z.null()])
      .describe("time of day if determinable"),
    weather: z.union([z.string(), z.null()]).describe("sunny/cloudy/rainy/etc"),
  }),

  // Video characteristics
  duration: z.union([z.number(), z.null()]).describe("Duration in seconds if known"),
  quality: z.enum(["high", "medium", "low", "unknown"]).describe("Overall video quality"),
  resolution: z.object({
    width: z.union([z.number(), z.null()]).describe("Video width in pixels if determinable"),
    height: z.union([z.number(), z.null()]).describe("Video height in pixels if determinable"),
  }),

  // Content analysis
  mood: z.string().describe("happy/serious/peaceful/energetic/melancholic/etc"),
  activity: z.string().describe("what's happening in the video"),
  relationships: z
    .union([z.string(), z.null()])
    .describe("interactions between subjects if multiple"),

  // Notable details
  people_present: z
    .union([z.array(z.string()), z.null()])
    .describe("descriptions of people visible in the video"),
  text_visible: z.union([z.array(z.string()), z.null()]).describe("any readable text in the video"),
  brand_elements: z
    .union([z.array(z.string()), z.null()])
    .describe("logos, brands, or commercial elements visible"),
  audio_present: z.boolean().describe("whether audio appears to be present"),
  has_speech: z.boolean().describe("whether speech/talking is detected"),
})

export default async function generateVideoSummary(
  videoRow: InferSelectModel<typeof videoUploadsTable>,
): Promise<GenerateVideoSummaryResponse> {
  if (!videoRow) {
    return { id: "", videoSummary: null, error: "Video upload id is required." }
  }

  if (!GOOGLE_API_KEY) {
    logger.error("[generateVideoSummary] GOOGLE_API_KEY is not configured")
    return { id: videoRow.id, videoSummary: null, error: "Google API key not configured" }
  }

  try {
    const supabase = createClient()
    const { data: signedUrl, error: signedUrlError } = await supabase.storage
      .from("agent-create-files")
      .createSignedUrl(videoRow.path, 3600) // 1 hour for video processing

    if (!signedUrl || signedUrlError) {
      logger.error("[generateVideoSummary] Error creating signed URL:", signedUrlError)
      return { id: videoRow.id, videoSummary: null, error: "Error creating signed URL" }
    }

    const prompt = `# Task: Analyze a video and provide a detailed structured description.

Your goal is to extract comprehensive visual and contextual information from the video that will be used to understand its content and context. Focus on objective observation while capturing the mood, atmosphere, and notable details.

# Video Details Schema Requirements:

## Core Visual Elements
- **subjects**: List all main subjects (people, objects, animals, buildings, landscapes, food, vehicles, etc.)
- **setting**: 
  - location: indoor/outdoor/specific place
  - environment: detailed description of surroundings
  - time_of_day: morning/afternoon/evening/night (if determinable)
  - weather: current weather conditions (if visible/relevant)

## Video Characteristics
- **duration**: Estimated duration in seconds (if determinable)
- **quality**: high/medium/low/unknown
- **resolution**: Estimated width and height in pixels (or null if unknown)

## Content Analysis
- **mood**: Overall emotional tone (happy/serious/peaceful/energetic/melancholic/etc.)
- **activity**: What's happening in the video
- **relationships**: Interactions between subjects if multiple people/objects

## Notable Details
- **people_present**: Descriptions of people visible (e.g., "young woman in business attire", "group of athletes")
- **text_visible**: Any readable text in the video
- **brand_elements**: Logos, brands, or commercial elements visible
- **audio_present**: Whether audio appears to be present in the video
- **has_speech**: Whether speech/talking is detected

# Analysis Guidelines:

Focus on:
- Comprehensive visual observation throughout the video
- Key moments and transitions
- Objective description of what's happening
- Capturing atmosphere and mood
- Identifying contextual clues and details
- Being thorough but concise

Avoid:
- Subjective interpretations beyond observable mood
- Assumptions about people's thoughts or feelings
- Over-analyzing or reading too much into details
- Missing obvious elements in favor of obscure ones

Respond ONLY with a valid JSON object matching the schema above.`

    logger.info(`[generateVideoSummary] Processing video ${videoRow.id} (${videoRow.name})`)

    // Use Gemini for video processing
    const videoSummary = await callLLM<z.infer<typeof videoSummarySchema>>(prompt, {
      apiKey: GOOGLE_API_KEY,
      maxTokens: 2000,
      zodSchema: videoSummarySchema,
      provider: "gemini-video",
      videoInput: {
        type: "video",
        mimeType: videoRow.mimeType,
        fileUri: signedUrl.signedUrl,
      },
    })

    if (!videoSummary) {
      logger.error(`[generateVideoSummary] Failed to generate summary for video ${videoRow.id}`)
      return { id: videoRow.id, videoSummary: null, error: "Failed to generate video summary" }
    }

    logger.info(`[generateVideoSummary] Successfully processed video ${videoRow.id}`)

    return { id: videoRow.id, videoSummary: videoSummary as VideoSummary, error: null }
  } catch (error) {
    logger.error("[generateVideoSummary] Error generating video summary:", error)
    return {
      id: videoRow.id,
      videoSummary: null,
      error: "Error generating video summary: " + error,
    }
  }
}
