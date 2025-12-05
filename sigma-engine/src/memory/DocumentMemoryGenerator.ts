import { DocumentSummary } from "@squib/db"
import logger from "@squib/logger"
import { MemoryCreateOptions } from "./types"

const SOURCE_TAG_PREFIX = "source:"

function slugify(value: string | undefined | null): string {
  if (!value) return ""
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "")
}

function slugifyDocumentName(name: string): string {
  return slugify(name) || "document"
}

export interface DocumentChunk {
  content: string
  importance: "high" | "medium" | "low"
  chunkType: "important_fact" | "key_concept" | "key_quote" | "action_item" | "context" | "metadata"
  section: string
  chunkIndex: number
  sourceInfo: {
    documentId: string
    documentName: string
    documentType: DocumentSummary["document_type"]
    originalSection?: string
  }
}

export interface DocumentMemoryOptions {
  agentId: string
  documentId: string
  documentName: string
  documentSummary: DocumentSummary
  parsedContent: string
  maxChunksPerDocument?: number
}

export class DocumentMemoryGenerator {
  private static readonly MAX_CHUNK_SIZE = 800 // Characters per chunk
  private static readonly MIN_CHUNK_SIZE = 100 // Minimum chunk size
  private static readonly CHUNK_OVERLAP = 100 // Character overlap between chunks

  /**
   * Generate memory chunks from a document summary and parsed content
   */
  static async generateMemoryChunks(
    options: DocumentMemoryOptions,
  ): Promise<MemoryCreateOptions[]> {
    const {
      agentId,
      documentId,
      documentName,
      documentSummary,
      parsedContent,
      maxChunksPerDocument = 20,
    } = options

    const memories: MemoryCreateOptions[] = []
    let chunkIndex = 0

    try {
      // 1. High Priority: Important Facts
      if (documentSummary.important_facts && documentSummary.important_facts.length > 0) {
        for (const fact of documentSummary.important_facts.slice(0, 5)) {
          memories.push(
            this.createDocumentMemory({
              agentId,
              content: fact,
              importance: "high",
              chunkType: "important_fact",
              chunkIndex: chunkIndex++,
              documentId,
              documentName,
              documentSummary,
              section: "Important Facts",
            }),
          )
        }
      }

      // 2. High Priority: Key Quotes
      if (documentSummary.key_quotes && documentSummary.key_quotes.length > 0) {
        for (const quote of documentSummary.key_quotes.slice(0, 3)) {
          memories.push(
            this.createDocumentMemory({
              agentId,
              content: quote,
              importance: "high",
              chunkType: "key_quote",
              chunkIndex: chunkIndex++,
              documentId,
              documentName,
              documentSummary,
              section: "Key Quotes",
            }),
          )
        }
      }

      // 3. High Priority: Action Items
      if (documentSummary.action_items && documentSummary.action_items.length > 0) {
        for (const actionItem of documentSummary.action_items.slice(0, 3)) {
          memories.push(
            this.createDocumentMemory({
              agentId,
              content: actionItem,
              importance: "high",
              chunkType: "action_item",
              chunkIndex: chunkIndex++,
              documentId,
              documentName,
              documentSummary,
              section: "Action Items",
            }),
          )
        }
      }

      // 4. Medium Priority: Key Concepts
      if (documentSummary.key_concepts && documentSummary.key_concepts.length > 0) {
        for (const concept of documentSummary.key_concepts.slice(0, 5)) {
          // Find context for concept in parsed content
          const conceptContext = this.findConceptContext(concept, parsedContent)
          memories.push(
            this.createDocumentMemory({
              agentId,
              content: conceptContext || concept,
              importance: "medium",
              chunkType: "key_concept",
              chunkIndex: chunkIndex++,
              documentId,
              documentName,
              documentSummary,
              section: "Key Concepts",
            }),
          )
        }
      }

      // 5. Medium Priority: Semantic Content Chunks
      if (memories.length < maxChunksPerDocument) {
        const remainingSlots = maxChunksPerDocument - memories.length
        const contentChunks = this.createSemanticChunks(
          parsedContent,
          documentSummary,
          remainingSlots,
        )

        for (const chunk of contentChunks) {
          memories.push(
            this.createDocumentMemory({
              agentId,
              content: chunk.content,
              importance: "medium",
              chunkType: "context",
              chunkIndex: chunkIndex++,
              documentId,
              documentName,
              documentSummary,
              section: chunk.section || "Content",
            }),
          )
        }
      }

      // 6. Low Priority: Metadata Summary (always include one)
      const metadataSummary = this.createMetadataSummary(documentSummary)
      memories.push(
        this.createDocumentMemory({
          agentId,
          content: metadataSummary,
          importance: "low",
          chunkType: "metadata",
          chunkIndex: chunkIndex++,
          documentId,
          documentName,
          documentSummary,
          section: "Document Metadata",
        }),
      )

      logger.info(`Generated ${memories.length} memory chunks for document ${documentName}`)
      return memories.slice(0, maxChunksPerDocument)
    } catch (error) {
      logger.error("Error generating document memory chunks:", error)
      throw error
    }
  }

  /**
   * Create a memory record from document chunk data
   */
  private static createDocumentMemory(options: {
    agentId: string
    content: string
    importance: "high" | "medium" | "low"
    chunkType: DocumentChunk["chunkType"]
    chunkIndex: number
    documentId: string
    documentName: string
    documentSummary: DocumentSummary
    section: string
  }): MemoryCreateOptions {
    const {
      agentId,
      content,
      importance,
      chunkType,
      chunkIndex,
      documentId,
      documentName,
      documentSummary,
      section,
    } = options

    // Create rich tags for filtering and search
    const tags = [
      "document",
      `document_type:${documentSummary.document_type}`,
      `importance:${importance}`,
      `chunk_type:${chunkType}`,
      ...documentSummary.main_topics.map((topic) => `topic:${topic.toLowerCase()}`),
      ...documentSummary.key_concepts
        .slice(0, 3)
        .map((concept) => `concept:${concept.toLowerCase()}`),
    ]

    // Add additional contextual tags
    if (documentSummary.tone) tags.push(`tone:${documentSummary.tone}`)
    if (documentSummary.complexity) tags.push(`complexity:${documentSummary.complexity}`)
    if (documentSummary.purpose) tags.push(`purpose:${documentSummary.purpose}`)
    tags.push(`${SOURCE_TAG_PREFIX}${slugifyDocumentName(documentName)}`)

    return {
      agentId,
      action: "knowledge", // New action type for document-derived memories
      content,
      platform: "document", // New platform type for document memories
      context: {
        topic: documentSummary.main_topics[0] || "general",
        thought: `Knowledge from ${documentSummary.document_type}: ${documentName}`,
        reasoning: `Extracted ${chunkType} with ${importance} importance from document analysis`,
        characterName: section,
        characterBio: `Document: ${documentName} (${documentSummary.document_type}, ${documentSummary.complexity} level)`,
      },
      platformId: documentId, // Link back to source document
      status: "approved", // Document knowledge is pre-approved
      tags,
      generateEmbedding: true,
    }
  }

  /**
   * Find contextual information for a concept in the parsed content
   */
  private static findConceptContext(concept: string, parsedContent: string): string | null {
    const sentences = parsedContent
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 20)

    // Find sentences containing the concept
    const conceptSentences = sentences.filter((sentence) =>
      sentence.toLowerCase().includes(concept.toLowerCase()),
    )

    if (conceptSentences.length === 0) {
      return null
    }

    // Return the first meaningful context (with some surrounding context)
    const firstMatch = conceptSentences[0]
    const sentenceIndex = sentences.indexOf(firstMatch)

    // Include previous and next sentence for context
    const contextSentences = sentences.slice(
      Math.max(0, sentenceIndex - 1),
      Math.min(sentences.length, sentenceIndex + 2),
    )

    const context = contextSentences.join(". ").trim()

    // Ensure it's not too long
    if (context.length > this.MAX_CHUNK_SIZE) {
      return context.substring(0, this.MAX_CHUNK_SIZE - 3) + "..."
    }

    return context
  }

  /**
   * Create semantic content chunks from parsed text
   */
  private static createSemanticChunks(
    parsedContent: string,
    documentSummary: DocumentSummary,
    maxChunks: number,
  ): Array<{ content: string; section?: string }> {
    const chunks: Array<{ content: string; section?: string }> = []

    // Split by common section markers
    const sections = this.splitIntoSections(parsedContent)

    for (const section of sections) {
      if (chunks.length >= maxChunks) break

      if (section.content.length <= this.MAX_CHUNK_SIZE) {
        // Section fits in one chunk
        if (section.content.length >= this.MIN_CHUNK_SIZE) {
          chunks.push({
            content: section.content.trim(),
            section: section.title,
          })
        }
      } else {
        // Split large section into smaller chunks
        const sectionChunks = this.splitTextIntoChunks(section.content)
        for (const chunk of sectionChunks.slice(0, maxChunks - chunks.length)) {
          chunks.push({
            content: chunk.trim(),
            section: section.title,
          })
        }
      }
    }

    return chunks
  }

  /**
   * Split text into logical sections
   */
  private static splitIntoSections(text: string): Array<{ title: string; content: string }> {
    // Try to identify section headers (basic heuristics)
    const lines = text
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
    const sections: Array<{ title: string; content: string }> = []

    let currentSection = { title: "Introduction", content: "" }

    for (const line of lines) {
      // Simple heuristic: lines that are short, contain certain keywords, or are in ALL CAPS might be headers
      const isLikelyHeader =
        line.length < 100 &&
        (line.includes(":") ||
          line.toUpperCase() === line ||
          /^(chapter|section|\d+\.|\w+:)/i.test(line) ||
          line.split(" ").length <= 8)

      if (isLikelyHeader && currentSection.content.length > this.MIN_CHUNK_SIZE) {
        // Start new section
        sections.push(currentSection)
        currentSection = { title: line, content: "" }
      } else {
        // Add to current section
        currentSection.content += (currentSection.content ? "\n" : "") + line
      }
    }

    // Add final section
    if (currentSection.content.length > this.MIN_CHUNK_SIZE) {
      sections.push(currentSection)
    }

    // If no sections found, treat entire text as one section
    if (sections.length === 0) {
      sections.push({ title: "Content", content: text })
    }

    return sections
  }

  /**
   * Split text into overlapping chunks
   */
  private static splitTextIntoChunks(text: string): string[] {
    const chunks: string[] = []
    let start = 0

    while (start < text.length) {
      let end = start + this.MAX_CHUNK_SIZE

      // Try to break at sentence boundary
      if (end < text.length) {
        const sentenceEnd = text.lastIndexOf(".", end)
        if (sentenceEnd > start + this.MIN_CHUNK_SIZE) {
          end = sentenceEnd + 1
        }
      }

      const chunk = text.substring(start, end)
      if (chunk.trim().length >= this.MIN_CHUNK_SIZE) {
        chunks.push(chunk)
      }

      // Move start position with overlap
      start = Math.max(start + this.MAX_CHUNK_SIZE - this.CHUNK_OVERLAP, end)
    }

    return chunks
  }

  /**
   * Create a metadata summary for the document
   */
  private static createMetadataSummary(documentSummary: DocumentSummary): string {
    const parts = [
      `Document: ${documentSummary.title || "Untitled"}`,
      `Type: ${documentSummary.document_type}`,
      `Topics: ${documentSummary.main_topics.join(", ")}`,
      `Tone: ${documentSummary.tone}`,
      `Complexity: ${documentSummary.complexity}`,
      `Purpose: ${documentSummary.purpose}`,
    ]

    if (documentSummary.word_count) {
      parts.push(`Length: ~${documentSummary.word_count} words`)
    }

    if (documentSummary.author) {
      parts.push(`Author: ${documentSummary.author}`)
    }

    if (documentSummary.companies_mentioned && documentSummary.companies_mentioned.length > 0) {
      parts.push(
        `Companies mentioned: ${documentSummary.companies_mentioned.slice(0, 3).join(", ")}`,
      )
    }

    return parts.join(". ")
  }
}
