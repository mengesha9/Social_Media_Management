"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, agentsTable, eq } from "@squib/db"

export default async function updateAgentCharacter(characterId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (!user || userError) {
      return { error: "User not found" }
    }

    await db
      .update(agentsTable)
      .set({
        characterId,
      })
      .where(eq(agentsTable.userId, user.id))
    return { error: null }
  } catch (error) {
    return { error: error }
  }
}
