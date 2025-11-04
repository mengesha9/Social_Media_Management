import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullLinkedinAgent } from "../../../types/agent"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY } from "../../../index"

/**
 * Memory Builder for LinkedIn Post Generation
 *
 * Handles all memory retrieval and formatting for post generation.
 * Builds consolidated memory instructions from various memory sources.
 */

/**
 * Get memory instructions for post generation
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
    const [fiveRecentPosts, fiveRejectedPosts, fiveRelevantPosts, relevantDocumentKnowledge] =
      await Promise.all([
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 5,
          orderBy: "recency",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 10,
          status: "rejected",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 5,
          orderBy: "recency",
          query: `Post about ${selectedTopic} with a ${selectedAdjective} tone/perspective`,
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "knowledge",
          platform: "document",
          limit: 4, // LinkedIn posts can be longer - 4 most relevant chunks
          orderBy: "relevance",
          query: `${selectedTopic} ${selectedAdjective} professional insights knowledge`,
        }),
      ])

    memorySections = [
      ` Do not repeat content from the recent posts
      <recent_posts>
      ${fiveRecentPosts.memories.map((memory) => memory.content).join("\n")}
      </recent_posts>`,
      `These posts were rejected by the user, if the user provided a reason, it is given, use it to avoid more rejections.
      <rejected_posts>
      ${fiveRejectedPosts.memories.map((memory) => `${memory.content}${memory.feedback?.reason ? `Feedback: "${memory.feedback.reason}"` : ""}`).join("\n")}
      </rejected_posts>`,
      `These posts are relevant to the topic and tone/perspective, use them to understand the user's preferences. Your post should be unique from these posts.
      <relevant_posts>
      ${fiveRelevantPosts.memories.map((memory) => memory.content).join("\n")}
      </relevant_posts>`,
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

      memorySections.push(`You may reference relevant professional knowledge from your uploaded documents to add depth and authority to your LinkedIn post. LinkedIn audience appreciates detailed insights:
      <document_knowledge>
      ${docKnowledge}
      </document_knowledge>`)
    }
  } catch (error) {
    // If memory retrieval fails, continue without memory context
    console.warn("Failed to retrieve memory context:", error)
  }

  // Use LLM to generate consolidated memory context
  if (memorySections.length > 0) {
    try {
      const memoryPrompt = `You are an assistant consolidating long-form creative and professional writing memory into a short working summary.

INPUT STRUCTURE:
1. "Do not repeat content from these sections:"
   → (Multiple long posts or text samples)

2. "These posts were rejected by the user:"
   → (Posts with attached rejection reasons)

3. "These posts are relevant to the topic:"
   → (Reference posts and why they matter)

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
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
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
      console.warn("Failed to consolidate memory with LLM:", error)
      return "No specific memory guidance available."
    }
  }

  return "No specific memory guidance available."
}
