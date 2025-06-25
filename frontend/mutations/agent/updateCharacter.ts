"use server"

import { charactersTable, db } from "@squib/db"
import { eq } from "drizzle-orm"

type Character = typeof charactersTable.$inferSelect
type CharacterUpdate = Partial<Omit<Character, "id" | "userId" | "finishedAt">>

export async function updateCharacter(
  characterId: string,
  updates: CharacterUpdate
): Promise<{
  data: Character | null
  error: string | null
}> {
  try {
    const [updatedCharacter] = await db
      .update(charactersTable)
      .set(updates)
      .where(eq(charactersTable.id, characterId))
      .returning()

    return { data: updatedCharacter, error: null }
  } catch (error) {
    console.error("Error updating character:", error)
    return { data: null, error: "Failed to update character" }
  }
}
