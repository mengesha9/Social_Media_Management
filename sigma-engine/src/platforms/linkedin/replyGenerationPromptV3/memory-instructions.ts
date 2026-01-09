import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"
import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullLinkedinAgent } from "../../../types/agent"

/**
 * Memory Builder for LinkedIn Reply Generation
 *
 * Handles all memory retrieval and formatting for reply generation.
 * Builds consolidated memory instructions from various memory sources.
 */

/**
 * Get memory instructions for reply generation
 * Retrieves and formats memory context from various sources
 */
export async function getMemoryInstructions(
  agentData: FullLinkedinAgent,
  selectedTopic: string | null,
  selectedAdjective: string | null,
): Promise<string> {
  const memoryAdapter = new MemoryAdapter()
  let memorySections: string[] = []

  try {
    const [fiveRecentReplies, fiveRejectedReplies, fiveRelevantReplies, relevantDocumentKnowledge] =
      await Promise.all([
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "reply",
          limit: 5,
          orderBy: "recency",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "reply",
          limit: 10,
          status: "rejected",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "reply",
          limit: 5,
          orderBy: "recency",
          query: `Reply about ${selectedTopic} with a ${selectedAdjective} tone/perspective`,
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "knowledge",
          platform: "document",
          limit: 4, // LinkedIn replies can be longer - 4 most relevant chunks
          orderBy: "relevance",
          query: `${selectedTopic} ${selectedAdjective} professional insights knowledge`,
        }),
      ])

    memorySections = [
      ` Do not repeat content from the recent replies
      <recent_replies>
      ${fiveRecentReplies.memories.map((memory) => memory.content).join("\n")}
      </recent_replies>`,
      `These replies were rejected by the user, if the user provided a reason, it is given, use it to avoid more rejections.
      <rejected_replies>
      ${fiveRejectedReplies.memories.map((memory) => `${memory.content}${memory.feedback?.reason ? `Feedback: "${memory.feedback.reason}"` : ""}`).join("\n")}
      </rejected_replies>`,
      `These replies are relevant to the topic and tone/perspective, use them to understand the user's preferences. Your reply should be unique from these replies.
      <relevant_replies>
      ${fiveRelevantReplies.memories.map((memory) => memory.content).join("\n")}
      </relevant_replies>`,
    ]

    // Add document knowledge as professional context for LinkedIn
    if (relevantDocumentKnowledge.memories.length > 0) {
      const docKnowledge = relevantDocumentKnowledge.memories
        .map((memory) => {
          const importanceTag =
            memory.tags?.find((tag) => tag.startsWith("importance:"))?.split(":")[1] || "medium"
          const sourceTag =
            memory.tags?.find((tag) => tag.startsWith("source:"))?.split(":")[1] || "document"
          return `[${importanceTag.toUpperCase()}] ${memory.content} (Source: ${sourceTag})`
        })
        .join("\n")

      memorySections.push(`You may reference relevant professional knowledge from your uploaded documents to add depth and authority to your LinkedIn reply. LinkedIn audience appreciates detailed insights:
      <document_knowledge>
      ${docKnowledge}
      </document_knowledge>`)
    }
  } catch (error) {
    // If memory retrieval fails, continue without memory context
    logger.warn("Failed to retrieve memory context", {
      error: error instanceof Error ? error.message : String(error),
    })
  }

  // Use LLM to generate consolidated memory context
  if (memorySections.length > 0) {
    try {
      const memoryPrompt = `You are an assistant consolidating long-form creative and professional writing memory into a short working summary.

INPUT STRUCTURE:
1. "Do not repeat content from these sections:"
   → (Multiple long replies or text samples)

2. "These replies were rejected by the user:"
   → (Replies with attached rejection reasons)

3. "These replies are relevant to the topic:"
   → (Reference replies and why they matter)

4. "Professional context:"
   → (Details about tone, audience, goals, or brand)

TASK:
Read all content carefully and output a single concise paragraph that:
- Summarizes which topics, phrases, and framings to AVOID.
- Summarizes which themes and angles REMAIN RELEVANT but must be approached differently.
- Uses plain, directive English suitable for inclusion in a system prompt.
- Does NOT reference or quote the original text.
- Keeps under 120 words.
- Focuses only on high-signal distinctions (what to avoid, what to emphasize, what's relevant).

OUTPUT FORMAT:
A single paragraph of guidance text — no bullet points, lists, or formatting.

Example output style:
"Do not reuse content about onboarding, setup guides, or claim submission steps. Prior drafts were rejected for being overly generic and self-promotional. Stay focused on under-coded claim detection and multi-payer coordination but present these ideas with fresh examples. Maintain an expert yet conversational tone that emphasizes practical billing insights over marketing language."

MEMORY CONTEXT:
${memorySections.join("\n\n")}`

      const consolidatedMemory = await callLLM(memoryPrompt, {
        apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
        provider: "groq",
        modelSize: "small",
        maxTokens: 200,
        temperature: 0.3,
        maxTimeout: 30000,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine", "memory-consolidation"],
          metadata: {
            platform: "linkedin",
            operation: "memory-consolidation",
          },
          userId: agentData.userId || agentData.id,
        },
      })

      return typeof consolidatedMemory === "string"
        ? consolidatedMemory
        : "No specific memory guidance available."
    } catch (error) {
      logger.warn("Failed to consolidate memory with LLM", {
        error: error instanceof Error ? error.message : String(error),
      })
      return "No specific memory guidance available."
    }
  }

  return "No specific memory guidance available."
}
