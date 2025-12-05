import { db, documentUploadsTable, eq } from "@squib/db"
import logger from "@squib/logger"
import { MemoryAdapter } from "../memory/MemoryAdapter"

export type KnowledgeRetrievalMode = "strict" | "loose"

export interface KnowledgeRetrievalParams {
  agentId: string
  query?: string
  limit?: number
  minSimilarity?: number
  mode?: KnowledgeRetrievalMode
}

export interface KnowledgeSnippet {
  memoryId: string
  content: string
  importance: "high" | "medium" | "low"
  chunkType: string
  source: {
    id?: string
    slug: string
    name: string
  } | null
  similarity?: number | null
  tags: string[]
}

export interface KnowledgeRetrievalResult {
  snippets: KnowledgeSnippet[]
  satisfied: boolean
  mode: KnowledgeRetrievalMode
  reason?: string
}

const DEFAULT_LIMIT = 6
const DEFAULT_MIN_SIMILARITY = 0.2

const SOURCE_TAG_PREFIX = "source:"
const IMPORTANCE_PREFIX = "importance:"
const CHUNK_PREFIX = "chunk_type:"

function slugifyDocumentName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
}

function parseImportance(value?: string | null): KnowledgeSnippet["importance"] {
  if (!value) return "medium"
  if (value === "high" || value === "medium" || value === "low") {
    return value
  }
  return "medium"
}

type DocumentRecord = {
  id: string
  name: string
}

function extractDocumentNameFromContext(context: any): string | undefined {
  if (!context || typeof context !== "object") {
    return undefined
  }

  const characterBio = typeof context.characterBio === "string" ? context.characterBio : undefined
  if (characterBio) {
    const bioMatch = characterBio.match(/Document:\s*(.+?)(?:\s*\(|$)/i)
    if (bioMatch && bioMatch[1]) {
      return bioMatch[1].trim()
    }
  }

  const thought = typeof context.thought === "string" ? context.thought : undefined
  if (thought) {
    const thoughtMatch = thought.match(/:\s*(.+)$/)
    if (thoughtMatch && thoughtMatch[1]) {
      return thoughtMatch[1].trim()
    }
  }

  return undefined
}

async function loadAgentDocuments(agentId: string): Promise<Record<string, DocumentRecord>> {
  try {
    const documents = await db
      .select({
        id: documentUploadsTable.id,
        name: documentUploadsTable.name,
      })
      .from(documentUploadsTable)
      .where(eq(documentUploadsTable.agentId, agentId))

    return documents.reduce<Record<string, DocumentRecord>>((acc, doc) => {
      acc[slugifyDocumentName(doc.name)] = doc
      return acc
    }, {})
  } catch (error) {
    logger.error("[KnowledgeBaseAdapter] Failed to load agent documents", {
      agentId,
      error,
    })
    return {}
  }
}

export class KnowledgeBaseAdapter {
  private memoryAdapter: MemoryAdapter

  constructor(memoryAdapter?: MemoryAdapter) {
    this.memoryAdapter = memoryAdapter ?? new MemoryAdapter()
  }

  async retrieveKnowledge(params: KnowledgeRetrievalParams): Promise<KnowledgeRetrievalResult> {
    const mode: KnowledgeRetrievalMode = params.mode ?? "loose"
    const limit = params.limit ?? DEFAULT_LIMIT
    const minSimilarity = params.minSimilarity ?? DEFAULT_MIN_SIMILARITY

    const searchResult = await this.memoryAdapter.searchMemories({
      agentId: params.agentId,
      query: params.query,
      action: "knowledge",
      platform: "document",
      orderBy: "relevance",
      limit,
    })

    const documents = await loadAgentDocuments(params.agentId)

    const snippets = searchResult.memories
      .map((memory) => {
        const tags = memory.tags || []
        const importanceTag = tags.find((tag) => tag.startsWith(IMPORTANCE_PREFIX))
        const chunkTag = tags.find((tag) => tag.startsWith(CHUNK_PREFIX))
        const sourceTag = tags.find((tag) => tag.startsWith(SOURCE_TAG_PREFIX))

        const importance = parseImportance(importanceTag?.split(":")[1] || null)
        const chunkType = chunkTag?.split(":")[1] || "context"
        let source = null as KnowledgeSnippet["source"]
        let slugFromTag: string | null = null

        if (sourceTag) {
          slugFromTag = sourceTag.substring(SOURCE_TAG_PREFIX.length)
          const documentRecord = documents[slugFromTag]
          source = {
            id: documentRecord?.id,
            slug: slugFromTag,
            name: documentRecord?.name || slugFromTag.replace(/_/g, " "),
          }
        }

        if (!source) {
          const memoryContext = (memory as { context?: unknown } | null)?.context
          const derivedName = extractDocumentNameFromContext(memoryContext)
          if (derivedName) {
            const derivedSlug = slugifyDocumentName(derivedName)
            const documentRecord = documents[derivedSlug]
            source = {
              id: documentRecord?.id,
              slug: documentRecord?.id ? derivedSlug : (slugFromTag ?? derivedSlug),
              name: documentRecord?.name || derivedName,
            }
          }
        }

        return {
          memoryId: memory.id,
          content: memory.content,
          importance,
          chunkType,
          source,
          similarity: memory.similarity,
          tags,
        }
      })
      .filter((snippet) => {
        if (snippet.similarity == null) return true
        return snippet.similarity >= minSimilarity
      })

    const satisfied = mode === "loose" ? snippets.length > 0 : snippets.length >= Math.min(limit, 1)

    if (!satisfied && mode === "strict") {
      logger.warn("[KnowledgeBaseAdapter] Strict mode retrieval failed", {
        agentId: params.agentId,
        query: params.query,
        retrieved: snippets.length,
      })
    }

    return {
      snippets,
      satisfied,
      mode,
      reason:
        satisfied || mode === "loose"
          ? undefined
          : "Knowledge base did not return enough high-confidence snippets",
    }
  }
}
