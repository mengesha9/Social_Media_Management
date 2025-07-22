import Anthropic from "@anthropic-ai/sdk"
import {
  FirefliesData,
  ClaudeMeetingAnalysis,
  BasePrompt,
} from "../prompts/basePrompt"
import { GeneralPrompt } from "../prompts/generalPrompt"
import { DemoPrompt } from "../prompts/demoPrompt"
import logger from "@squib/logger"

class ClaudeService {
  private client: Anthropic

  constructor() {
    this.client = new Anthropic({
      apiKey: process.env.CRM_ANTHROPIC_KEY || "",
    })

    if (!process.env.CRM_ANTHROPIC_KEY) {
      logger.warn("CRM_ANTHROPIC_KEY not found in environment variables")
    }
  }

  // Determines the appropriate prompt strategy based on meeting title keywords,
  // returning specialized prompt builders for demo meetings or general meetings.
  static getPrompt(data: FirefliesData): BasePrompt {
    const title = data.transcript.title.toLowerCase()

    // Check if this is a demo meeting
    if (title.includes("demo") || title.includes("Demo")) {
      return new DemoPrompt()
    }

    return new GeneralPrompt()
  }

  // Analyzes Fireflies meeting data using Claude AI to extract participant information,
  // meeting classification, and task recommendations, returning structured analysis results.
  async analyzeMeeting(
    firefliesData: FirefliesData
  ): Promise<ClaudeMeetingAnalysis | null> {
    try {
      // Get the appropriate prompt based on meeting type
      const promptBuilder = ClaudeService.getPrompt(firefliesData)
      const prompt = promptBuilder.buildPrompt(firefliesData)

      const message = await this.client.messages.create({
        model: "claude-3-7-sonnet-20250219",
        max_tokens: 10000,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      })

      const response = message.content[0]
      if (response.type !== "text") {
        throw new Error("Unexpected response type from Claude")
      }

      let jsonText = response.text.trim()

      // Check if response is wrapped in markdown code blocks
      if (jsonText.startsWith("```json")) {
        // Extract content between ```json and ```
        const jsonMatch = jsonText.match(/```json\s*([\s\S]*?)\s*```/)
        if (jsonMatch) {
          jsonText = jsonMatch[1].trim()
        }
      } else if (jsonText.startsWith("```")) {
        // Handle generic code blocks
        const codeMatch = jsonText.match(/```\s*([\s\S]*?)\s*```/)
        if (codeMatch) {
          jsonText = codeMatch[1].trim()
        }
      }

      // Parse the extracted JSON
      const analysis = JSON.parse(jsonText) as ClaudeMeetingAnalysis

      return analysis
    } catch (error) {
      logger.error("❌ Claude analysis failed:", error)
      return null
    }
  }
}

export default ClaudeService
