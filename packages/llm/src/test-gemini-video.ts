/**
 * Test script for gemini-video provider
 *
 * Usage:
 *   GOOGLE_API_KEY=your-key npx tsx src/test-gemini-video.ts
 *
 * Or with a custom video:
 *   GOOGLE_API_KEY=your-key VIDEO_URL=https://example.com/video.mp4 npx tsx src/test-gemini-video.ts
 */

import { z } from "zod"
import callLLM from "./index"

// VideoSummary schema matching the DB type
const VideoSummarySchema = z.object({
  subjects: z.array(z.string()),
  setting: z.object({
    location: z.string(),
    environment: z.string(),
    time_of_day: z.enum(["morning", "afternoon", "evening", "night", "unknown"]).nullable(),
    weather: z.string().nullable(),
  }),
  duration: z.number().nullable(),
  quality: z.enum(["high", "medium", "low", "unknown"]),
  resolution: z.object({
    width: z.number().nullable(),
    height: z.number().nullable(),
  }),
  mood: z.string(),
  activity: z.string(),
  relationships: z.string().nullable(),
  people_present: z.array(z.string()).nullable(),
  text_visible: z.array(z.string()).nullable(),
  brand_elements: z.array(z.string()).nullable(),
  audio_present: z.boolean(),
  has_speech: z.boolean(),
})

async function testGeminiVideo() {
  const apiKey = process.env.GOOGLE_API_KEY
  if (!apiKey) {
    console.error("❌ GOOGLE_API_KEY environment variable is required")
    process.exit(1)
  }

  // Use a sample video - Big Buck Bunny (public domain, short clip)
  const videoUrl =
    process.env.VIDEO_URL ||
    "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4"

  console.log("🎬 Testing Gemini Video Provider")
  console.log(`📹 Video URL: ${videoUrl}`)
  console.log("")

  const prompt = `Analyze this video and provide a detailed summary. Extract all relevant information about the visual content, setting, mood, and any notable elements.`

  try {
    console.log("⏳ Processing video with Gemini...")
    const result = await callLLM<z.infer<typeof VideoSummarySchema>>(prompt, {
      provider: "gemini-video",
      apiKey,
      videoInput: {
        type: "video",
        mimeType: "video/mp4",
        fileUri: videoUrl, // Will be fetched and converted to base64 by the provider
      },
      zodSchema: VideoSummarySchema,
      maxTokens: 2000,
      temperature: 0.3,
      maxRetries: 2,
      maxTimeout: 120000, // 2 minutes for video processing
    })

    if (result) {
      console.log("✅ Success! Video Summary:")
      console.log(JSON.stringify(result, null, 2))
    } else {
      console.error("❌ No result returned from Gemini")
    }
  } catch (error) {
    console.error("❌ Error:", error)
  }
}

testGeminiVideo()
