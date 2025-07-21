import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY, OPENAI_CHAR_KEY } from "express-api/src"
import createClient from "../../../utils/createClient"
import { imageUploadsTable, InferSelectModel } from "@squib/db"
import logger from "@squib/logger"

type GenerateImageSummaryResponse = {
  id: string
  imageSummary: z.infer<typeof imageSummarySchema> | null
  error: string | null
}

const imageSummarySchema = z.object({
  // Core visual elements
  subjects: z
    .array(z.string())
    .describe(
      "Main subjects in the image like people, objects, animals, buildings, landscapes, food, vehicles",
    ),

  setting: z.object({
    location: z.string().describe("indoor/outdoor/specific place"),
    environment: z.string().describe("description of surroundings"),
    time_of_day: z
      .union([z.enum(["morning", "afternoon", "evening", "night", "unknown"]), z.null()])
      .describe("time of day if determinable"),
    weather: z.union([z.string(), z.null()]).describe("sunny/cloudy/rainy/etc"),
  }),

  // Visual characteristics
  composition: z.object({
    viewpoint: z.enum(["close-up", "medium shot", "wide shot", "aerial", "ground level", "other"]),
    angle: z.enum(["straight on", "from below", "from above", "side view", "diagonal", "other"]),
    focal_point: z.string().describe("what draws the eye first"),
  }),

  colors: z.object({
    dominant_colors: z.array(z.string()).describe("primary colors in the image"),
    color_mood: z.enum(["warm", "cool", "vibrant", "muted", "monochrome", "mixed"]),
  }),

  lighting: z.object({
    type: z.enum(["natural", "artificial", "mixed"]),
    quality: z.enum(["bright", "dim", "dramatic", "soft", "harsh"]),
    direction: z.enum(["front-lit", "back-lit", "side-lit", "top-lit", "mixed"]),
  }),

  // Emotional and contextual elements
  mood: z.string().describe("happy/serious/peaceful/energetic/melancholic/etc"),
  activity: z.string().describe("what's happening in the image"),
  relationships: z
    .union([z.string(), z.null()])
    .describe("interactions between subjects if multiple"),

  // Technical details (if relevant)
  style: z.enum(["photograph", "illustration", "artwork", "screenshot", "digital art", "other"]),
  quality: z.enum(["sharp", "blurry", "grainy", "professional", "candid", "filtered"]),

  // Contextual hints
  cultural_elements: z
    .union([z.array(z.string()), z.null()])
    .describe("any cultural, regional, or social indicators"),
  time_indicators: z
    .union([z.array(z.string()), z.null()])
    .describe("clues about when this was taken - fashion, technology, etc"),

  // Notable details
  interesting_details: z
    .union([z.array(z.string()), z.null()])
    .describe("small but significant elements that add character"),
  text_visible: z.union([z.array(z.string()), z.null()]).describe("any readable text in the image"),
  brand_elements: z
    .union([z.array(z.string()), z.null()])
    .describe("logos, brands, or commercial elements visible"),
  overall_summary: z
    .string()
    .describe(
      "a concise summary of the image, capturing the essence of the visual and emotional elements",
    ),
})

export default async function generateImageSummary(
  imageRow: InferSelectModel<typeof imageUploadsTable>,
): Promise<GenerateImageSummaryResponse> {
  if (!imageRow) {
    return { id: "", imageSummary: null, error: `Image upload id is required.` }
  }

  try {
    const supabase = createClient()
    const { data: signedUrl, error: signedUrlError } = await supabase.storage
      .from("agent-create-files")
      .createSignedUrl(imageRow.path, 600)
    if (!signedUrl || signedUrlError) {
      logger.error("Error creating signed URL:", signedUrlError)
      return { id: imageRow.id, imageSummary: null, error: "Error creating signed URL" }
    }

    const prompt = `# Task: Analyze an image and provide a detailed structured description according to the schema.

Your goal is to extract comprehensive visual and contextual information from the image that will be used to generate persona-based descriptions later. Focus on objective observation while capturing the mood, atmosphere, and notable details that would help someone understand the full context of the image.

# Image Details Schema Requirements:

## Core Visual Elements
- **subjects**: List all main subjects (people, objects, animals, buildings, landscapes, food, vehicles, etc.)
- **setting**: 
  - location: indoor/outdoor/specific place
  - environment: detailed description of surroundings
  - time_of_day: morning/afternoon/evening/night (if determinable)
  - weather: current weather conditions (if visible/relevant)

## Visual Characteristics
- **composition**:
  - viewpoint: close-up/medium shot/wide shot/aerial/ground level
  - angle: straight on/from below/from above/side view/diagonal
  - focal_point: what draws the eye first
- **colors**:
  - dominant_colors: primary colors present in the image
  - color_mood: warm/cool/vibrant/muted/monochrome/mixed
- **lighting**:
  - type: natural/artificial/mixed
  - quality: bright/dim/dramatic/soft/harsh
  - direction: front-lit/back-lit/side-lit/top-lit/mixed

## Emotional and Contextual Elements
- **mood**: overall emotional tone (happy/serious/peaceful/energetic/melancholic/etc.)
- **activity**: what's happening in the image
- **relationships**: interactions between subjects if multiple people/objects

## Technical Details
- **style**: photograph/illustration/artwork/screenshot/digital art/other
- **quality**: sharp/blurry/grainy/professional/candid/filtered

## Contextual Hints (if applicable)
- **cultural_elements**: cultural, regional, or social indicators
- **time_indicators**: clues about when this was taken (fashion, technology, architecture, etc.)
- **interesting_details**: small but significant elements that add character
- **text_visible**: any readable text in the image
- **brand_elements**: logos, brands, or commercial elements visible

# Overall Summary
- Provide a concise summary of the image, capturing the essence of the visual and emotional elements. This is where you can add any details about the image that weren't captured in the structured fields.

# Analysis Guidelines:

Focus on:
- Comprehensive visual observation
- Objective description of what's present
- Capturing atmosphere and mood
- Identifying contextual clues and details
- Noting technical and artistic elements
- Being thorough but concise

Avoid:
- Subjective interpretations beyond observable mood
- Assumptions about people's thoughts or feelings
- Over-analyzing or reading too much into details
- Missing obvious elements in favor of obscure ones

# Output Format:

Your response should ONLY contain a JSON object that matches the ImageDetails schema:

{
  "subjects": ["subject1", "subject2"],
  "setting": {
    "location": "description",
    "environment": "description",
    "time_of_day": "morning/afternoon/evening/night",
    "weather": "description"
  },
  "composition": {
    "viewpoint": "viewpoint_type",
    "angle": "angle_type",
    "focal_point": "description"
  },
  "colors": {
    "dominant_colors": ["color1", "color2"],
    "color_mood": "mood_type"
  },
  "lighting": {
    "type": "lighting_type",
    "quality": "quality_type",
    "direction": "direction_type"
  },
  "mood": "overall_mood",
  "activity": "what's happening",
  "relationships": "description of interactions",
  "style": "image_style",
  "quality": "image_quality",
  "cultural_elements": ["element1", "element2"],
  "time_indicators": ["indicator1", "indicator2"],
  "interesting_details": ["detail1", "detail2"],
  "text_visible": ["text1", "text2"],
  "brand_elements": ["brand1", "brand2"]
  "overall_summary": "a concise summary of the image, capturing the essence of the visual and emotional elements"
}

Omit any fields that are not applicable or determinable from the image. Ensure all enum values match the schema requirements exactly.`

    // try open ai - fallback to anthropic
    let imageSummary = null
    try {
      imageSummary = await callLLM<z.infer<typeof imageSummarySchema>>(signedUrl.signedUrl, {
        apiKey: OPENAI_CHAR_KEY,
        maxTokens: 2000,
        zodSchema: imageSummarySchema,
        systemPrompt: prompt,
        provider: "openai-vision",
      })
    } catch (error) {
      logger.error("Error generating image summary with open ai:", error)
      logger.error("Falling back to anthropic")
      imageSummary = await callLLM<z.infer<typeof imageSummarySchema>>(signedUrl.signedUrl, {
        apiKey: ANTHROPIC_CHAR_KEY,
        maxTokens: 2000,
        zodSchema: imageSummarySchema,
        systemPrompt: prompt,
        provider: "anthropic-vision",
      })
    }

    return { id: imageRow.id, imageSummary: imageSummary, error: null }
  } catch (error) {
    logger.error("Error generating image summary:", error)
    return {
      id: imageRow.id,
      imageSummary: null,
      error: "Error generating image summary: " + error,
    }
  }
}
