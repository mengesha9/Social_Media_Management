import Anthropic from "@anthropic-ai/sdk";
import { FirefliesData, ClaudeMeetingAnalysis } from "../prompts/base-prompt";
import { PromptFactory } from "../prompts/prompt-factory";

class ClaudeService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY || "",
    });

    if (!process.env.ANTHROPIC_API_KEY) {
      console.warn("ANTHROPIC_API_KEY not found in environment variables");
    }
  }

  async analyzeMeeting(
    firefliesData: FirefliesData
  ): Promise<ClaudeMeetingAnalysis | null> {
    try {
      console.log("🤖 Starting Claude analysis of meeting data...");

      // Get the appropriate prompt based on meeting type
      const promptBuilder = PromptFactory.getPrompt(firefliesData);
      const prompt = promptBuilder.buildPrompt(firefliesData);
      console.log("📝 Prompt length:", prompt.length, "characters");

      const message = await this.client.messages.create({
        model: "claude-3-7-sonnet-20250219",
        max_tokens: 10000,
        messages: [
          {
            role: "user",
            content: prompt,
          },
        ],
      });

      const response = message.content[0];
      if (response.type !== "text") {
        throw new Error("Unexpected response type from Claude");
      }

      console.log(
        "🔍 Raw Claude response:",
        response.text.substring(0, 200) + "..."
      );

      // Extract JSON from markdown code blocks if present
      let jsonText = response.text.trim();

      // Check if response is wrapped in markdown code blocks
      if (jsonText.startsWith("```json")) {
        // Extract content between ```json and ```
        const jsonMatch = jsonText.match(/```json\s*([\s\S]*?)\s*```/);
        if (jsonMatch) {
          jsonText = jsonMatch[1].trim();
        }
      } else if (jsonText.startsWith("```")) {
        // Handle generic code blocks
        const codeMatch = jsonText.match(/```\s*([\s\S]*?)\s*```/);
        if (codeMatch) {
          jsonText = codeMatch[1].trim();
        }
      }

      // Parse the extracted JSON
      const analysis = JSON.parse(jsonText) as ClaudeMeetingAnalysis;

      console.log("✅ Claude analysis completed successfully");
      return analysis;
    } catch (error) {
      console.error("❌ Claude analysis failed:", error);
      return null;
    }
  }
}

export default ClaudeService;
