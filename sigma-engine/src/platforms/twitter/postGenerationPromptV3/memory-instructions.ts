import logger from "@squib/logger"
import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullTwitterAgent } from "../../../types/agent"
import callLLM from "@squib/llm"
import { ANTHROPIC_KEY } from "../../../index"

/**
 * Get memory instructions for Twitter post generation V3
 * 
 * This module retrieves relevant memories and consolidates them using a small LLM
 * to create concise, actionable guidance for post generation.
 */
export async function getMemoryInstructions(
  agentData: FullTwitterAgent,
  selectedTopic: string | null,
  selectedAdjective: string | null,
): Promise<string> {
  const memoryAdapter = new MemoryAdapter()
  let memorySections: string[] = []

  try {
    // Fetch all memory categories in parallel
    const [fiveRecentTweets, fiveRejectedTweets, fiveRelevantTweets, relevantDocumentKnowledge] =
      await Promise.all([
        // Recent tweets to avoid repetition
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 5,
          orderBy: "recency",
        }),
        // Rejected tweets to learn from feedback
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 10,
          status: "rejected",
        }),
        // Topic-relevant tweets for style consistency
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          limit: 5,
          orderBy: "recency",
          query: `Tweet about ${selectedTopic} with a ${selectedAdjective} tone`,
        }),
        // Document knowledge for authority (lighter weight than LinkedIn)
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "knowledge",
          platform: "document",
          limit: 3, // Twitter: lighter weight - only 3 chunks
          orderBy: "relevance",
          query: `${selectedTopic} ${selectedAdjective} insights`,
        }),
      ])

    // Build memory sections for consolidation
    if (fiveRecentTweets.memories.length > 0) {
      memorySections.push(`Do not repeat content from recent tweets
<recent_tweets>
${fiveRecentTweets.memories.map((memory) => memory.content).join("\n")}
</recent_tweets>`)
    }

    if (fiveRejectedTweets.memories.length > 0) {
      memorySections.push(`These tweets were rejected, use feedback to improve
<rejected_tweets>
${fiveRejectedTweets.memories
  .map(
    (memory) =>
      `${memory.content}${memory.feedback?.reason ? ` Feedback: "${memory.feedback.reason}"` : ""}`,
  )
  .join("\n")}
</rejected_tweets>`)
    }

    if (fiveRelevantTweets.memories.length > 0) {
      memorySections.push(`Relevant tweets for this topic
<relevant_tweets>
${fiveRelevantTweets.memories.map((memory) => memory.content).join("\n")}
</relevant_tweets>`)
    }

    // Add document knowledge if available (supplementary context for Twitter)
    if (relevantDocumentKnowledge.memories.length > 0) {
      const docKnowledge = relevantDocumentKnowledge.memories
        .map((memory) => {
          const importanceTag =
            memory.tags?.find((tag) => tag.startsWith("importance:"))?.split(":")[1] || "medium"
          return `[${importanceTag.toUpperCase()}] ${memory.content}`
        })
        .join("\n")

      memorySections.push(`You may reference knowledge if it fits naturally (keep it brief for Twitter):
<document_knowledge>
${docKnowledge}
</document_knowledge>`)
    }

    logger.debug(
      `Retrieved memories for Twitter post generation: ${memorySections.length} sections`,
    )
  } catch (error) {
    logger.warn("Failed to retrieve memory context:", error)
    return "No specific memory guidance available."
  }

  // Consolidate memories via LLM (key innovation from LinkedIn V3)
  if (memorySections.length > 0) {
    try {
      const memoryPrompt = `You are consolidating Twitter memory into brief guidance.

INPUT: Recent tweets, rejected tweets, relevant tweets, and optional knowledge.

TASK:
Output a single concise paragraph (under 100 words) that:
- Summarizes what to AVOID (don't repeat these topics/framings)
- Summarizes what's RELEVANT (these themes work but need fresh angles)
- Uses directive language suitable for a tweet generation prompt
- Focuses on high-signal distinctions only
- Keeps it punchy for Twitter's 280 character limit context

OUTPUT: One paragraph, no formatting.

MEMORY CONTEXT:
${memorySections.join("\n\n")}`

      const consolidatedMemory = await callLLM(memoryPrompt, {
        apiKey: ANTHROPIC_KEY,
        provider: "anthropic",
        modelSize: "small",
        maxTokens: 150, // Shorter for Twitter than LinkedIn (200)
        temperature: 0.3,
        maxTimeout: 30000,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine", "memory-consolidation"],
          metadata: {
            platform: "twitter",
            operation: "memory-consolidation",
          },
          userId: agentData.userId || agentData.id,
        },
      })

      return typeof consolidatedMemory === "string"
        ? consolidatedMemory
        : "No specific memory guidance available."
    } catch (error) {
      logger.warn("Failed to consolidate memory:", error)
      return "No specific memory guidance available."
    }
  }

  return "No specific memory guidance available."
}


