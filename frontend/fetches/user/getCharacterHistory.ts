import { and, charactersTable, db, eq } from "@squib/db"
import { getUserInfo } from "./getUserInfo"

export default async function getCharacterHistory(agentId: string) {
  try {
    const user = await getUserInfo()
    if (user.error || !user.data) {
      console.error("[getCharacterHistory] Error fetching user info", user.error)
      return { data: null, error: user.error }
    }
    const characters = await db.query.charactersTable.findMany({
      where: and(eq(charactersTable.userId, user.data.id), eq(charactersTable.agentId, agentId)),
    })
    return { data: characters, error: null }
  } catch (error) {
    console.error("[getCharacterHistory] Error fetching character history", error)
    return { data: null, error: "Error fetching character history" }
  }
}
