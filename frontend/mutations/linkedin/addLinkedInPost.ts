"use server"

import checkIsAdmin from "@/fetches/checkIsAdmin"
import { createLinkedinPostSchema, type CreateLinkedinPostInput } from "@/lib/validations/linkedin"
import { db, linkedinPostDumpTable } from "@squib/db"
import logger from "@squib/logger"
import Together from "together-ai"

const togetherKey = process.env.TOGETHER_API_KEY
if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}

const together = new Together({
  apiKey: togetherKey,
})

export async function addLinkedInPost(input: CreateLinkedinPostInput) {
  const isAdmin = await checkIsAdmin()
  if (!isAdmin) {
    return { data: null, error: "Unauthorized - Admin access required" }
  }

  try {
    // Validate input
    const validatedInput = createLinkedinPostSchema.parse(input)

    // Generate embedding for post content
    const embeddingResponse = await together.embeddings.create({
      model: "BAAI/bge-large-en-v1.5",
      input: validatedInput.content,
    })

    const embedding = embeddingResponse.data[0]?.embedding
    if (!embedding) {
      throw new Error("Failed to generate embedding")
    }

    const [post] = await db
      .insert(linkedinPostDumpTable)
      .values({
        content: validatedInput.content,
        authorId: validatedInput.authorId,
        postedAt: validatedInput.postedAt,
        embedding: embedding,
        postId: validatedInput.postId,
      })
      .returning()

    return { data: post, error: null }
  } catch (error) {
    logger.error("Error creating LinkedIn post", {
      error: error instanceof Error ? error.message : String(error),
      authorId: input.authorId,
      postId: input.postId,
    })
    if (error instanceof Error) {
      return { data: null, error: error.message }
    }
    return { data: null, error: "Failed to create post" }
  }
}
