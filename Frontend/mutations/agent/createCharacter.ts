"use server"

import { createClient } from "@/lib/supabase/server"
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
    const supabase = await createClient()

    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()

    if (error) {
      console.error("Error fetching user:", error)
      return { data: null, error: "Failed to fetch user" }
    }

    if (!user) {
      console.error("User not authenticated during character creation")
      return { data: null, error: "User not authenticated" }
    }

    console.log("Creating character for user:", user.id)

    const [character] = await db
      .insert(charactersTable)
      .values({
        userId: user.id,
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

    console.log("Character created successfully:", character.id, "for user:", character.userId)
    return { data: character, error: null }
  } catch (error) {
    console.error("Error creating character:", error)
    return { data: null, error: "Failed to create character" }
  }
}
