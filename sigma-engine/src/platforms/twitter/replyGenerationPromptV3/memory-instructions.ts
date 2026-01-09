import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"
import { KnowledgeBaseAdapter } from "../../../knowledge/KnowledgeBaseAdapter"
import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullTwitterAgent } from "../../../types/agent"

/**
 * Get memory instructions for Twitter reply generation V3
 *
 * Similar to post generation but focused on reply-specific memories
 */
export async function getMemoryInstructions(
  agentData: FullTwitterAgent,
  selectedTopic: string | null,
  selectedAdjective: string | null,
): Promise<string> {
  const memoryAdapter = new MemoryAdapter()
  const knowledgeAdapter = new KnowledgeBaseAdapter(memoryAdapter)
  let memorySections: string[] = []

  try {
    logger.info(
      `[Twitter V3 Reply] Retrieving memories for agent ${agentData.id}, topic: ${selectedTopic || "any"}, adjective: ${selectedAdjective || "any"}`,
    )

    // Build topic query only if we have topic/adjective
    const topicQuery =
      selectedTopic && selectedAdjective
        ? `Reply about ${selectedTopic} with a ${selectedAdjective} tone`
        : selectedTopic
          ? `Reply about ${selectedTopic}`
          : selectedAdjective
            ? `Reply with a ${selectedAdjective} tone`
            : undefined

    // Build document query only if we have topic/adjective
    const docQuery =
      selectedTopic && selectedAdjective
        ? `${selectedTopic} ${selectedAdjective} insights`
        : selectedTopic
          ? `${selectedTopic} insights`
          : selectedAdjective
            ? `${selectedAdjective} content insights`
            : "general knowledge insights"

    // Fetch reply-specific memories in parallel
    const [fiveRecentReplies, fiveRejectedReplies, fiveRelevantReplies] = await Promise.all([
      // Recent replies to avoid repetition
      memoryAdapter.searchMemories({
        agentId: agentData.id,
        action: "reply",
        limit: 5,
        orderBy: "recency",
      }),
      // Rejected replies to learn from feedback
      memoryAdapter.searchMemories({
        agentId: agentData.id,
        action: "reply",
        limit: 10,
        status: "rejected",
      }),
      // Topic-relevant replies for style consistency (only if we have a query)
      topicQuery
        ? memoryAdapter.searchMemories({
            agentId: agentData.id,
            action: "reply",
            limit: 5,
            orderBy: "relevance",
            query: topicQuery,
          })
        : { memories: [], totalCount: 0, queryTimeMs: 0 },
    ])

    const documentKnowledgeResult = await knowledgeAdapter.retrieveKnowledge({
      agentId: agentData.id,
      query: docQuery,
      limit: 3,
      mode: "loose",
    })

    logger.info(
      `[Twitter V3 Reply] Memory retrieval complete: ${fiveRecentReplies.memories.length} recent, ${fiveRejectedReplies.memories.length} rejected, ${fiveRelevantReplies.memories.length} relevant, ${documentKnowledgeResult.snippets.length} knowledge`,
    )

    // Build memory sections for consolidation
    if (fiveRecentReplies.memories.length > 0) {
      memorySections.push(`Do not repeat content from recent replies
<recent_replies>
${fiveRecentReplies.memories.map((memory) => memory.content).join("\n")}
</recent_replies>`)
    }

    if (fiveRejectedReplies.memories.length > 0) {
      memorySections.push(`These replies were rejected, use feedback to improve
<rejected_replies>
${fiveRejectedReplies.memories
  .map(
    (memory) =>
      `${memory.content}${memory.feedback?.reason ? ` Feedback: "${memory.feedback.reason}"` : ""}`,
  )
  .join("\n")}
</rejected_replies>`)
    }

    if (fiveRelevantReplies.memories.length > 0) {
      memorySections.push(`Relevant replies for this topic
<relevant_replies>
${fiveRelevantReplies.memories.map((memory) => memory.content).join("\n")}
</relevant_replies>`)
    }

    // Add document knowledge if available (very light for replies)
    if (documentKnowledgeResult.snippets.length > 0) {
      const docKnowledge = documentKnowledgeResult.snippets
        .map((snippet, index) => {
          const citation = `KB${index + 1}`
          const sourceName = snippet.source?.name || snippet.source?.slug || "knowledge source"
          return `[${citation}] [${snippet.importance.toUpperCase()}] ${snippet.content} (Source: ${sourceName})`
        })
        .join("\n")

      memorySections.push(`Only reference approved knowledge when responding. If you use a fact below, include the matching [KB#] in your reasoning:
<document_knowledge>
${docKnowledge}
</document_knowledge>`)
    }

    logger.info(
      `[Twitter V3 Reply] Built ${memorySections.length} memory sections for consolidation`,
    )
  } catch (error) {
    logger.error("[Twitter V3 Reply] Failed to retrieve memory context:", error)
    return "No specific memory guidance available."
  }

  // Consolidate memories via LLM
  if (memorySections.length > 0) {
    try {
      logger.info(
        `[Twitter V3 Reply] Starting LLM memory consolidation for ${memorySections.join("\n\n").length} chars of raw memory`,
      )

      const memoryPrompt = `You are consolidating Twitter reply memory into brief guidance.

INPUT: Recent replies, rejected replies, relevant replies, and optional knowledge.

TASK:
Output a single concise paragraph (under 80 words) that:
- Summarizes what to AVOID (don't repeat these reply patterns)
- Summarizes what's RELEVANT (these reply styles work)
- Uses directive language suitable for a reply generation prompt
- Focuses on high-signal distinctions only
- Keeps it very brief for Twitter's 280 character reply context
- Reminds the reply generator to cite [KB#] markers when using knowledge facts

OUTPUT: One paragraph, no formatting.

MEMORY CONTEXT:
${memorySections.join("\n\n")}`

      const consolidatedMemory = await callLLM(memoryPrompt, {
        apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
        provider: "groq",
        modelSize: "small",
        maxTokens: 120, // Even shorter for replies
        temperature: 0.3,
        maxTimeout: 30000,
        tracking: {
          flowType: "agent-workflow",
          tags: ["sigma-engine", "memory-consolidation"],
          metadata: {
            platform: "twitter",
            operation: "reply-memory-consolidation",
          },
          userId: agentData.userId || agentData.id,
        },
      })

      const result =
        typeof consolidatedMemory === "string"
          ? consolidatedMemory
          : "No specific memory guidance available."

      logger.info(
        `[Twitter V3 Reply] Memory consolidation complete: ${result.length} chars of guidance`,
      )
      return result
    } catch (error) {
      logger.error("[Twitter V3 Reply] Failed to consolidate memory:", error)
      return "No specific memory guidance available."
    }
  }

  logger.info("[Twitter V3 Reply] No memories to consolidate, returning default guidance")
  return "No specific memory guidance available."
}
