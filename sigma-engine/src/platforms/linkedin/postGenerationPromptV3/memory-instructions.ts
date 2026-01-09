import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { ANTHROPIC_KEY } from "../../../index"
import {
  KnowledgeBaseAdapter,
  KnowledgeRetrievalMode,
  KnowledgeSnippet,
} from "../../../knowledge/KnowledgeBaseAdapter"
import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullLinkedinAgent } from "../../../types/agent"

interface MemoryInstructionOptions {
  knowledgeSnippets?: KnowledgeSnippet[]
  knowledgeMode?: "off" | KnowledgeRetrievalMode
}

export async function getMemoryInstructions(
  agentData: FullLinkedinAgent,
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
    logger.info("📚 MEMORY RETRIEVAL STARTED (LinkedIn)")
    logger.info("=".repeat(80))
    logger.info(`[LinkedIn V3] Agent: ${agentData.id}`)
    logger.info(`[LinkedIn V3] Topic: ${selectedTopic || "any"}`)
    logger.info(`[LinkedIn V3] Adjective: ${selectedAdjective || "any"}`)

    const topicQuery =
      selectedTopic && selectedAdjective
        ? `LinkedIn post about ${selectedTopic} with a ${selectedAdjective} tone`
        : selectedTopic
          ? `LinkedIn post about ${selectedTopic}`
          : selectedAdjective
            ? `LinkedIn post with a ${selectedAdjective} tone`
            : undefined

    const docQuery =
      selectedTopic && selectedAdjective
        ? `${selectedTopic} ${selectedAdjective} professional insights`
        : selectedTopic
          ? `${selectedTopic} professional insights`
          : selectedAdjective
            ? `${selectedAdjective} LinkedIn insights`
            : "general professional insights"

    logger.info(`[LinkedIn V3] Post Query: "${topicQuery || "none"}"`)
    logger.info(`[LinkedIn V3] Document Query: "${docQuery}"`)
    logger.info("-".repeat(80))

    const [fiveRecentPosts, fiveRejectedPosts, fiveRelevantPosts] = await Promise.all([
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
    logger.info(`   Recent posts: ${fiveRecentPosts.memories.length}`)
    logger.info(`   Rejected posts: ${fiveRejectedPosts.memories.length}`)
    logger.info(`   Relevant posts: ${fiveRelevantPosts.memories.length}`)

    if (knowledgeMode === "off") {
      logger.info("[LinkedIn V3] Knowledge grounding disabled for memory instructions")
    } else if (options.knowledgeSnippets && options.knowledgeSnippets.length > 0) {
      knowledgeSnippets = options.knowledgeSnippets
      logger.info(
        `[LinkedIn V3] Using provided knowledge snippets for memory instructions (count: ${knowledgeSnippets.length}, mode: ${knowledgeMode})`,
      )
    } else {
      const documentKnowledgeResult = await knowledgeAdapter.retrieveKnowledge({
        agentId: agentData.id,
        query: docQuery,
        limit: knowledgeMode === "strict" ? 10 : 6,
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
          trimmedContent.split("\n").forEach((line) => logger.info(`         ${line}`))
        } else {
          logger.info("     - Content: (empty)")
        }
      })
      logger.info("-".repeat(80))
    } else if (knowledgeMode !== "off") {
      logger.warn("⚠️  NO DOCUMENT KNOWLEDGE FOUND")
      logger.warn(`   Query used: "${docQuery}"`)
      logger.warn("   This means either:")
      logger.warn("   1. No documents uploaded to knowledge base")
      logger.warn("   2. Documents not yet processed into memory chunks")
      logger.warn("   3. Query did not match any document content (low similarity)")
      logger.info("-".repeat(80))
    }

    if (fiveRecentPosts.memories.length > 0) {
      memorySections.push(`Do not repeat content from recent posts
<recent_posts>
${fiveRecentPosts.memories.map((memory) => memory.content).join("\n")}
</recent_posts>`)
    }

    if (fiveRejectedPosts.memories.length > 0) {
      const constraintLines = fiveRejectedPosts.memories.map((memory) => {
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
        if (sanitizedContent.length > 220) {
          sanitizedContent = `${sanitizedContent.slice(0, 217)}...`
        }
        const example = sanitizedContent.length > 0 ? ` (Example: "${sanitizedContent}")` : ""
        return `- HARD AVOID: ${feedbackReason}${keywords}${example}`
      })

      memorySections.push(`Hard constraints from rejected feedback
<hard_constraints>
${constraintLines.join("\n")}
</hard_constraints>`)

      logger.info("[LinkedIn V3] Hard constraints extracted from rejected feedback", {
        agentId: agentData.id,
        constraintCount: constraintLines.length,
        constraints: constraintLines,
      })

      hardConstraintLines.push(...constraintLines)

      memorySections.push(`These posts were rejected, use feedback to avoid the same issues
<rejected_posts>
${fiveRejectedPosts.memories
  .map(
    (memory) =>
      `${memory.content}${memory.feedback?.reason ? ` Feedback: "${memory.feedback.reason}"` : ""}`,
  )
  .join("\n")}
</rejected_posts>`)
    }

    if (fiveRelevantPosts.memories.length > 0) {
      memorySections.push(`Relevant posts for this topic
<relevant_posts>
${fiveRelevantPosts.memories.map((memory) => memory.content).join("\n")}
</relevant_posts>`)
    }

    if (knowledgeMode !== "off" && knowledgeSnippets.length > 0) {
      const markers = knowledgeSnippets.map((_, index) => `KB${index + 1}`).join(", ")
      const knowledgeDirective =
        knowledgeMode === "strict"
          ? "STRICT: Knowledge grounding is enabled. Every factual statement in the LinkedIn post must cite the matching [KB#] marker."
          : "Knowledge grounding is available. Use the approved knowledge when it strengthens the post and cite the matching [KB#] marker."

      memorySections.push(`${knowledgeDirective} Available markers: ${markers}.`)
      hasKnowledgeDirective = true
    }
  } catch (error) {
    logger.error("Failed to retrieve memory context:", error)
  }

  if (memorySections.length > 0) {
    try {
      logger.info("🤖 LLM CONSOLIDATION STARTED")
      const memoryPrompt = `You are an assistant consolidating LinkedIn writing memory into a short working summary.

INPUT STRUCTURE:
1. Recent posts to avoid repeating
2. Hard constraints from rejected feedback (if present)
3. Posts rejected by the user (with reasons when available)
4. Posts relevant to the current focus
5. Knowledge grounding directives (if provided)

TASK:
Produce at most two bullet points summarizing actionable positive guidance. Do NOT repeat or rewrite the hard constraints — they will be supplied separately. Focus on what worked well (KEEP items) for future posts.

OUTPUT FORMAT:
RELEVANT:
- KEEP: <helpful positive guidance or "NONE">
- KEEP: <optional second line>

INSTRUCTIONS:
- Provide no other text outside the RELEVANT block.
- If there is no positive guidance, output "RELEVANT:\n- KEEP: NONE" only.
- Avoid referencing the <hard_constraints> section directly.
- If knowledge directives exist in the input, you may remind the user to cite [KB#] markers inside the RELEVANT block.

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

      const summarisedRelevant =
        typeof consolidatedMemory === "string"
          ? consolidatedMemory.trim()
          : "RELEVANT:\n- KEEP: NONE"

      logger.info(`✅ CONSOLIDATED (RELEVANT): "${summarisedRelevant}"`)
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
      logger.error("Failed to consolidate memory with LLM:", error)
      const avoidBlock =
        hardConstraintLines.length > 0 ? hardConstraintLines.join("\n") : "- HARD AVOID: NONE"
      let fallback = `AVOID:\n${avoidBlock}\n\nRELEVANT:\n- KEEP: NONE`
      if (hasKnowledgeDirective) {
        fallback += `\n\nWhen using factual statements, remember to cite [KB#] markers from the approved knowledge.`
      }
      return fallback
    }
  }

  const avoidBlock =
    hardConstraintLines.length > 0 ? hardConstraintLines.join("\n") : "- HARD AVOID: NONE"
  let defaultGuidance = `AVOID:\n${avoidBlock}\n\nRELEVANT:\n- KEEP: NONE`
  if (hasKnowledgeDirective) {
    defaultGuidance += `\n\nWhen using factual statements, remember to cite [KB#] markers from the approved knowledge.`
  }
  return defaultGuidance
}
