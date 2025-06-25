"use server"

import { db, charactersTable, eq } from "@squib/db"
import { getUserInfo } from "./getUserInfo"

type Character = typeof charactersTable.$inferSelect

export async function getUserCharacter(): Promise<{
  data: Character | null
  error: string | null
}> {
  try {
    const { data: user, error: userError } = await getUserInfo()

    if (userError || !user) {
      return { data: null, error: "User not found" }
    }

    const character = await db.query.charactersTable.findFirst({
      where: eq(charactersTable.userId, user.id),
    })

    return { data: character || null, error: null }
  } catch (error) {
    console.error("Error fetching user character:", error)
    return { data: null, error: "Failed to fetch character data" }
  }
}
