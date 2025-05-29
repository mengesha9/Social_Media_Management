"use server"

import { socialSchema } from "@/schemas/onboarding/form-schemas"
import { charactersTable, db } from "@squib/db"
import { z } from "zod"

type Character = typeof charactersTable.$inferSelect

export async function createCharacter(
  values: z.infer<typeof socialSchema>
): Promise<{
  data: Character | null
  error: string | null
}> {
  const result = socialSchema.safeParse(values)

  if (!result.success) {
    return { data: null, error: result.error.message }
  }

  const { data } = result
  try {
    const [character] = await db
      .insert(charactersTable)
      .values({
        name: "",
        username: "",
        websites: "",
        credentials: {
          twitter: {
            username: data.username,
            email: data.email,
            password: data.password,
          },  
        },
        system: "",
        bio: [],
        lore: [],
        adjectives: [],
        knowledge: [],
        postExamples: [],
        topics: [],
        messageExamples: [],
        style: {
          all: [],
          chat: [],
          post: [],
        },
      })
      .returning()

    return { data: character, error: null }
  } catch (error) {
    console.error("Error creating character:", error)
    return { data: null, error: "Failed to create character" }
  }
}
