import callLLM from "@squib/llm"
import logger from "@squib/logger"
import { MemoryAdapter } from "../../../memory/MemoryAdapter"
import { FullRedditAgent } from "../../../types/agent"

const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || ""

export async function getMemoryInstructions(
  agentData: FullRedditAgent,
  selectedTopic: string | null,
  selectedAdjective: string | null,
): Promise<string> {
  const memoryAdapter = new MemoryAdapter()
  let memorySections: string[] = []

  try {
    // PARALLEL MEMORY RETRIEVAL - critical for performance
    const [fiveRecentPosts, fiveRejectedPosts, fiveRelevantPosts, relevantDocumentKnowledge] =
      await Promise.all([
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          platform: "reddit",
          limit: 5,
          orderBy: "recency",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          platform: "reddit",
          limit: 10,
          status: "rejected",
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "post",
          platform: "reddit",
          limit: 5,
          orderBy: "recency",
          query:
            selectedTopic && selectedAdjective
              ? `Post about ${selectedTopic} with a ${selectedAdjective} tone/perspective`
              : undefined,
        }),
        memoryAdapter.searchMemories({
          agentId: agentData.id,
          action: "knowledge",
          platform: "document",
          limit: 2, // Reddit posts are shorter - only 2 most relevant chunks
          orderBy: "relevance",
          query:
            selectedTopic && selectedAdjective
              ? `${selectedTopic} ${selectedAdjective} casual insights knowledge`
              : undefined,
        }),
      ])

    // Build memory sections with structured tags
    if (fiveRecentPosts.memories.length > 0) {
      memorySections.push(
        `<recent_posts>${fiveRecentPosts.memories.map((m) => m.content).join("\n")}</recent_posts>`,
      )
    }

    if (fiveRejectedPosts.memories.length > 0) {
      memorySections.push(
        `<rejected_posts>${fiveRejectedPosts.memories
          .map(
            (m) => `${m.content}${m.feedback?.reason ? ` Feedback: "${m.feedback.reason}"` : ""}`,
          )
          .join("\n")}</rejected_posts>`,
      )
    }

    if (fiveRelevantPosts.memories.length > 0) {
      memorySections.push(
        `<relevant_posts>${fiveRelevantPosts.memories.map((m) => m.content).join("\n")}</relevant_posts>`,
      )
    }

    // Document knowledge with importance tags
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
      memorySections.push(`<document_knowledge>${docKnowledge}</document_knowledge>`)
    }
  } catch (error) {
    logger.warn("Failed to retrieve memory context", {
      error: error instanceof Error ? error.message : String(error),
    })
  }

  // LLM CONSOLIDATION - reduces tokens and improves signal
  if (memorySections.length > 0) {
    try {
      const memoryPrompt = `You are an assistant consolidating Reddit posting memory into a short working summary.

INPUT STRUCTURE:
1. "Do not repeat content from these sections:"
   → (Multiple Reddit posts or text samples)
2. "These posts were rejected by the user:"
   → (Posts with attached rejection reasons)
3. "These posts are relevant to the topic:"
   → (Reference posts and why they matter)
4. "Community context:"
   → (Details about tone, subreddit culture, or topics)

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
"Do not reuse content about startup funding, hiring processes, or team building strategies. Prior drafts were rejected for sounding too corporate and LinkedIn-esque. Stay focused on technical implementation challenges and community-specific pain points but present these ideas with fresh examples and a more casual tone. Maintain an authentic voice that emphasizes practical insights over thought leadership language."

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
          tags: ["sigma-engine", "memory-consolidation", "channel:reddit"],
          metadata: { platform: "reddit", operation: "memory-consolidation" },
          userId: agentData.userId || agentData.id,
          agentId: agentData.id,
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
