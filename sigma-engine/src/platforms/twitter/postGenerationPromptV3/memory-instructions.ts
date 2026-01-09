import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"
import {
  KnowledgeBaseAdapter,
  KnowledgeRetrievalMode,
  KnowledgeSnippet,
} from "../../../knowledge/KnowledgeBaseAdapter"
import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullTwitterAgent } from "../../../types/agent"

/**
 * Get memory instructions for Twitter post generation V3
 *
 * This module retrieves relevant memories and consolidates them using a small LLM
 * to create concise, actionable guidance for post generation.
 */
interface MemoryInstructionOptions {
  knowledgeSnippets?: KnowledgeSnippet[]
  knowledgeMode?: "off" | KnowledgeRetrievalMode
}

export async function getMemoryInstructions(
  agentData: FullTwitterAgent,
  selectedTopic: string | null,
  selectedAdjective: string | null,
  options: MemoryInstructionOptions = {},
): Promise<string> {
  const memoryAdapter = new MemoryAdapter()
  const knowledgeAdapter = new KnowledgeBaseAdapter(memoryAdapter)
  let memorySections: string[] = []
  const hardConstraintLines: string[] = []
  let hasKnowledgeDirective = false

  try {
    logger.info("=".repeat(80))
    logger.info("📚 MEMORY RETRIEVAL STARTED")
    logger.info("=".repeat(80))
    logger.info(`[Twitter V3] Agent: ${agentData.id}`)
    logger.info(`[Twitter V3] Topic: ${selectedTopic || "any"}`)
    logger.info(`[Twitter V3] Adjective: ${selectedAdjective || "any"}`)

    // Build topic query only if we have topic/adjective
    const topicQuery =
      selectedTopic && selectedAdjective
        ? `Tweet about ${selectedTopic} with a ${selectedAdjective} tone`
        : selectedTopic
          ? `Tweet about ${selectedTopic}`
          : selectedAdjective
            ? `Tweet with a ${selectedAdjective} tone`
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

    logger.info(`[Twitter V3] Post Query: "${topicQuery || "none"}"`)
    logger.info(`[Twitter V3] Document Query: "${docQuery}"`)
    logger.info("-".repeat(80))

    // Fetch all memory categories in parallel
    const [fiveRecentTweets, fiveRejectedTweets, fiveRelevantTweets] = await Promise.all([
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
      // Topic-relevant tweets for style consistency (only if we have a query)
      topicQuery
        ? memoryAdapter.searchMemories({
            agentId: agentData.id,
            action: "post",
            limit: 5,
            orderBy: "relevance",
            query: topicQuery,
          })
        : { memories: [], totalCount: 0, queryTimeMs: 0 },
    ])

    const knowledgeMode = options.knowledgeMode ?? "loose"
    let knowledgeSnippets: KnowledgeSnippet[] = []

    logger.info("-".repeat(80))
    logger.info("✅ MEMORY SEARCH RESULTS:")
    logger.info(`   Recent posts: ${fiveRecentTweets.memories.length}`)
    logger.info(`   Rejected posts: ${fiveRejectedTweets.memories.length}`)
    logger.info(`   Relevant posts: ${fiveRelevantTweets.memories.length}`)

    if (knowledgeMode === "off") {
      logger.info("[Twitter V3] Knowledge grounding disabled for memory instructions")
    } else if (options.knowledgeSnippets && options.knowledgeSnippets.length > 0) {
      knowledgeSnippets = options.knowledgeSnippets
      logger.info(
        `[Twitter V3] Using provided knowledge snippets for memory instructions (count: ${knowledgeSnippets.length}, mode: ${knowledgeMode})`,
      )
    } else {
      const documentKnowledgeResult = await knowledgeAdapter.retrieveKnowledge({
        agentId: agentData.id,
        query: docQuery,
        limit: 4,
        mode: knowledgeMode === "strict" ? "strict" : "loose",
      })

      knowledgeSnippets = documentKnowledgeResult.snippets

      logger.info("-".repeat(80))
      logger.info(
        `   📄 Document knowledge chunks: ${documentKnowledgeResult.snippets.length} (mode: ${documentKnowledgeResult.mode})`,
      )
      logger.info("-".repeat(80))

      if (documentKnowledgeResult.snippets.length === 0 && knowledgeMode === "strict") {
        logger.warn(
          "⚠️  Strict knowledge mode requested but no snippets found during memory retrieval",
        )
      }
    }

    logger.info(
      `   📄 Document knowledge chunks: ${knowledgeSnippets.length} (mode: ${knowledgeMode})`,
    )
    logger.info("-".repeat(80))

    // Detailed document knowledge logging
    if (knowledgeSnippets.length > 0) {
      logger.info("📄 DOCUMENT KNOWLEDGE DETAILS:")
      knowledgeSnippets.forEach((snippet, index) => {
        const citationLabel = `KB${index + 1}`
        logger.info(`   Chunk ${index + 1} (${citationLabel}):`)
        logger.info(`     - Similarity: ${snippet.similarity?.toFixed(4) || "N/A"}`)
        logger.info(`     - Source: ${snippet.source?.name || snippet.source?.slug || "unknown"}`)
        logger.info(`     - Importance: ${snippet.importance}`)
        logger.info(`     - Chunk type: ${snippet.chunkType}`)
        const trimmedContent = snippet.content.trim()
        if (trimmedContent.length > 0) {
          logger.info("     - Content:")
          trimmedContent.split("\n").forEach((line) => {
            logger.info(`         ${line}`)
          })
        } else {
          logger.info("     - Content: (empty)")
        }
      })
      logger.info("-".repeat(80))
    } else {
      logger.warn("⚠️  NO DOCUMENT KNOWLEDGE FOUND")
      logger.warn(`   Query used: "${docQuery}"`)
      logger.warn("   This means either:")
      logger.warn("   1. No documents uploaded to knowledge base")
      logger.warn("   2. Documents not yet processed into memory chunks")
      logger.warn("   3. Query did not match any document content (low similarity)")
      logger.info("-".repeat(80))
    }

    // Build memory sections for consolidation
    if (fiveRecentTweets.memories.length > 0) {
      memorySections.push(`Do not repeat content from recent tweets
<recent_tweets>
${fiveRecentTweets.memories.map((memory) => memory.content).join("\n")}
</recent_tweets>`)
    }

    if (fiveRejectedTweets.memories.length > 0) {
      const constraintLines = fiveRejectedTweets.memories.map((memory) => {
        const feedbackReason = memory.feedback?.reason
          ? memory.feedback.reason.toUpperCase()
          : "AVOID THIS PATTERN"
        const keywords =
          Array.isArray(memory.feedback?.keywords) && memory.feedback.keywords.length > 0
            ? ` KEYWORDS: ${memory.feedback.keywords.map((kw) => kw.toUpperCase()).join(", ")}`
            : ""
        let sanitizedContent =
          typeof memory.content === "string" ? memory.content : JSON.stringify(memory.content)
        sanitizedContent = sanitizedContent.replace(/\s+/g, " ").trim()
        if (sanitizedContent.length > 180) {
          sanitizedContent = `${sanitizedContent.slice(0, 177)}...`
        }
        const example = sanitizedContent.length > 0 ? ` (Example: "${sanitizedContent}")` : ""
        return `- HARD AVOID: ${feedbackReason}${keywords}${example}`
      })

      memorySections.push(`Hard constraints from rejected feedback
<hard_constraints>
${constraintLines.join("\n")}
</hard_constraints>`)

      logger.info("[Twitter V3] Hard constraints extracted from rejected feedback", {
        agentId: agentData.id,
        constraintCount: constraintLines.length,
        constraints: constraintLines,
      })

      hardConstraintLines.push(...constraintLines)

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
    if (knowledgeMode !== "off" && knowledgeSnippets.length > 0) {
      const markers = knowledgeSnippets.map((_, index) => `KB${index + 1}`).join(", ")
      const knowledgeDirective =
        knowledgeMode === "strict"
          ? "STRICT: Knowledge grounding is enabled. The tweet must cite the matching [KB#] marker for every factual statement."
          : "Knowledge grounding is available. Use the approved knowledge when helpful and cite the matching [KB#] marker."

      memorySections.push(`${knowledgeDirective} Available markers: ${markers}.`)
      hasKnowledgeDirective = true
    }

    logger.info(`[Twitter V3] Built ${memorySections.length} memory sections for consolidation`)
    logger.info("📝 MEMORY SECTIONS TO CONSOLIDATE:")
    memorySections.forEach((section, index) => {
      const firstLine = section.split("\n")[0]
      logger.info(`   Section ${index + 1}: ${firstLine}`)
      logger.info(`   Length: ${section.length} chars`)
    })
    logger.info("-".repeat(80))
  } catch (error) {
    logger.error("[Twitter V3] Failed to retrieve memory context:", error)
    return "No specific memory guidance available."
  }

  // Consolidate memories via LLM (key innovation from LinkedIn V3)
  if (memorySections.length > 0) {
    try {
      const rawMemoryLength = memorySections.join("\n\n").length
      logger.info("=".repeat(80))
      logger.info("🤖 LLM MEMORY CONSOLIDATION STARTED")
      logger.info("=".repeat(80))
      logger.info(`[Twitter V3] Raw memory input: ${rawMemoryLength} chars`)

      const memoryPrompt = `You are consolidating Twitter memory into brief guidance.

INPUT: Recent tweets, rejected tweets, relevant tweets, and optional knowledge.

TASK:
Output at most two bullet points summarizing actionable positive guidance. Focus on what works (KEEP items) and do NOT repeat or rewrite any hard constraints—the system will handle them separately.

OUTPUT FORMAT:
RELEVANT:
- KEEP: <helpful positive guidance or "NONE">
- KEEP: <optional second line>

INSTRUCTIONS:
- Provide no other text outside the RELEVANT block.
- If there is no positive guidance, output "RELEVANT:\n- KEEP: NONE" only.
- Avoid referencing the <hard_constraints> section directly.
- If document knowledge is present, you may remind the user to cite [KB#] markers inside the RELEVANT section.

MEMORY CONTEXT:
${memorySections.join("\n\n")}`

      const consolidatedMemory = await callLLM(memoryPrompt, {
        apiKey: process.env.GROQ_API_KEY || ANTHROPIC_KEY,
        provider: "groq",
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

      const summarisedRelevant =
        typeof consolidatedMemory === "string"
          ? consolidatedMemory.trim()
          : "RELEVANT:\n- KEEP: NONE"

      logger.info("=".repeat(80))
      logger.info("✅ MEMORY CONSOLIDATION COMPLETE")
      logger.info("=".repeat(80))
      logger.info(`   Input: ${rawMemoryLength} chars`)
      logger.info(`   Output: ${summarisedRelevant.length} chars`)
      logger.info(
        `   Compression: ${((1 - summarisedRelevant.length / rawMemoryLength) * 100).toFixed(1)}%`,
      )
      logger.info("-".repeat(80))
      logger.info("📋 CONSOLIDATED (RELEVANT) GUIDANCE:")
      logger.info(`   "${summarisedRelevant}"`)
      logger.info("=".repeat(80))

      const avoidBlock =
        hardConstraintLines.length > 0 ? hardConstraintLines.join("\n") : "- HARD AVOID: NONE"

      let relevantBlock = summarisedRelevant
      if (!relevantBlock.startsWith("RELEVANT:")) {
        relevantBlock = `RELEVANT:\n${relevantBlock}`
      }
      if (!relevantBlock.includes("- KEEP:")) {
        relevantBlock = "RELEVANT:\n- KEEP: NONE"
      }

      let finalInstructions = `AVOID:\n${avoidBlock}\n\n${relevantBlock}`

      if (hasKnowledgeDirective) {
        finalInstructions += `\n\nWhen using factual statements, remember to cite [KB#] markers from the approved knowledge.`
      }

      return finalInstructions
    } catch (error) {
      logger.error("[Twitter V3] Failed to consolidate memory:", error)
      return "AVOID:\n- HARD AVOID: NONE\n\nRELEVANT:\n- KEEP: NONE"
    }
  }

  logger.info("[Twitter V3] No memories to consolidate, returning default guidance")
  const avoidBlock =
    hardConstraintLines.length > 0 ? hardConstraintLines.join("\n") : "- HARD AVOID: NONE"
  let defaultGuidance = `AVOID:\n${avoidBlock}\n\nRELEVANT:\n- KEEP: NONE`
  if (hasKnowledgeDirective) {
    defaultGuidance += `\n\nWhen using factual statements, remember to cite [KB#] markers from the approved knowledge.`
  }
  return defaultGuidance
}
