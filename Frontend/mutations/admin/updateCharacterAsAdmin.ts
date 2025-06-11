"use server"

import { createClient } from "@/lib/supabase/server"
import { charactersTable, db } from "@squib/db"
import { eq } from "drizzle-orm"

type Character = typeof charactersTable.$inferSelect
type CharacterUpdate = Partial<Omit<Character, "id" | "userId" | "finishedAt">>

const ADMIN_EMAILS = ["dj@heysquib.com", "dclerici77@gmail.com", "admin@heysquib.com"]

export async function updateCharacterAsAdmin(
  characterId: string,
  updates: CharacterUpdate
): Promise<{
  data: Character | null
  error: string | null
}> {
  try {
    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError) {
      console.error("Error fetching user:", authError)
      return { data: null, error: "Failed to authenticate user" }
    }

    if (!user) {
      return { data: null, error: "User not authenticated" }
    }

    // Check if the current user is an admin
    const userEmail = user.email
    if (!userEmail || !ADMIN_EMAILS.includes(userEmail)) {
      console.error("Non-admin user attempted admin update:", userEmail)
      return { data: null, error: "Unauthorized: Admin access required" }
    }

    console.log("Admin update character - Admin email:", userEmail)
    console.log("Admin update character - Character ID:", characterId)

    // Verify the character exists
    const [existingCharacter] = await db
      .select()
      .from(charactersTable)
      .where(eq(charactersTable.id, characterId))
      .limit(1)

    if (!existingCharacter) {
      console.error("Character not found:", characterId)
      return { data: null, error: "Character not found" }
    }

    console.log("Admin update character - Character userId:", existingCharacter.userId)

    // Update the character (admins can update any character)
    const [updatedCharacter] = await db
      .update(charactersTable)
      .set(updates)
      .where(eq(charactersTable.id, characterId))
      .returning()

    console.log("Character updated successfully by admin:", updatedCharacter.id)
    return { data: updatedCharacter, error: null }
  } catch (error) {
    console.error("Error updating character as admin:", error)
    return { data: null, error: "Failed to update character" }
  }
} 