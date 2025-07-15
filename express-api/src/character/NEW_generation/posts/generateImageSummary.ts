import z from "zod"
import callLLM from "@squib/llm"
import { ANTHROPIC_CHAR_KEY } from "express-api/src"
import createClient from "../../../utils/createClient"

type GenerateImageSummaryResponse = {
  imageSummary: string | null
  error: string | null
}

export default async function generateImageSummary(imagePath: string): Promise<GenerateImageSummaryResponse> {
  try {
    const imageSummarySchema = z.object({
      summary: z.string(),
    })

    const supabase = createClient()

    const { data: signedUrl, error: signedUrlError } = await supabase.storage
      .from("agent-create-files")
      .createSignedUrl(imagePath, 60)
    if (!signedUrl || signedUrlError) {
      console.error("Error creating signed URL:", signedUrlError)
      return { imageSummary: null, error: "Error creating signed URL" }
    }

    const promptObject = [
      {
        type: "image",
        source: {
          type: "url",
          url: signedUrl
        }
      },
      {
        type: "text",
        text: "Describe this image."
      }
    ]
    const prompt = JSON.stringify(promptObject)
    const imageSummary = await callLLM<z.infer<typeof imageSummarySchema>>(prompt, {
      apiKey: ANTHROPIC_CHAR_KEY,
      maxTokens: 2000,
      zodSchema: imageSummarySchema,
      provider: "vision",
    })
    console.log("imageSummary", imageSummary)

    return { imageSummary: imageSummary?.summary || 'No summary generated', error: null }
  } catch (error) {
    console.error("Error generating image summary:", error)
    return { imageSummary: null, error: "Error generating image summary: " + error }
  }
}