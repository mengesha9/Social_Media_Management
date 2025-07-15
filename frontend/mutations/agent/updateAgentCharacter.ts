"use server"

import { getUserInfo } from "@/fetches/user/getUserInfo"
import { db, elizaAgentTable, eq } from "@squib/db"

export default async function updateAgentCharacter(characterId: string) {
  try {
    const { data: user, error: userError } = await getUserInfo()
    if (!user || userError) {
      return { error: "User not found" }
    }

    await db
      .update(elizaAgentTable)
      .set({
        characterId,
      })
      .where(eq(elizaAgentTable.userId, user.id))
    return { error: null }
  } catch (error) {
    return { error: error }
  }
}
