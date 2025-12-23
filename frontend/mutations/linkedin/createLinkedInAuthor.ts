"use server"

import checkIsAdmin from "@/fetches/checkIsAdmin"
import { fetchLinkedInAvatar } from "@/lib/linkedin/fetchLinkedInAvatar"
import {
  createLinkedinAuthorSchema,
  type CreateLinkedinAuthorInput,
} from "@/lib/validations/linkedin"
import { db, linkedinAuthorDumpTable } from "@squib/db"
import logger from "@squib/logger"
import Together from "together-ai"

const togetherKey = process.env.TOGETHER_API_KEY
if (!togetherKey) {
  throw new Error("TOGETHER_API_KEY is not set")
}

const together = new Together({
  apiKey: togetherKey,
})

export async function createLinkedInAuthor(input: CreateLinkedinAuthorInput) {
  const isAdmin = await checkIsAdmin()
  if (!isAdmin) {
    return { data: null, error: "Unauthorized - Admin access required" }
  }

  try {
    const validatedInput = createLinkedinAuthorSchema.parse(input)

    const experienceText = validatedInput.experience
      ?.map(
        (exp) =>
          `${exp.title || ""} at ${exp.company}${exp.description ? ": " + exp.description : ""}`,
      )
      .join(". ")

    const educationText = validatedInput.education
      ?.map(
        (edu) =>
          `${edu.title || ""} at ${edu.name}${edu.description ? ": " + edu.description : ""}`,
      )
      .join(". ")

    const profileText =
      `${validatedInput.name}. ${validatedInput.title}. Experience: ${experienceText}. Education: ${educationText}`.trim()

    const embeddingResponse = await together.embeddings.create({
      model: "BAAI/bge-large-en-v1.5",
      input: profileText,
    })

    const embedding = embeddingResponse.data[0]?.embedding
    if (!embedding) {
      throw new Error("Failed to generate embedding")
    }

    let avatar: string | null = null
    if (validatedInput.authorURL) {
      try {
        avatar = await fetchLinkedInAvatar(validatedInput.authorURL)
      } catch (error) {
        logger.error(`Failed to fetch LinkedIn avatar for ${validatedInput.authorURL}:`, error)
      }
    }

    const [author] = await db
      .insert(linkedinAuthorDumpTable)
      .values({
        name: validatedInput.name,
        title: validatedInput.title,
        authorURL: validatedInput.authorURL,
        avatar: avatar,
        experience: validatedInput.experience || [],
        education: validatedInput.education || [],
        embedding: embedding,
      })
      .returning()

    return { data: author, error: null }
  } catch (error) {
    logger.error("Error creating LinkedIn author", {
      error: error instanceof Error ? error.message : String(error),
      authorName: input.name,
    })
    if (error instanceof Error) {
      return { data: null, error: error.message }
    }
    return { data: null, error: "Failed to create author" }
  }
}
